//! "Edit a copy with AI": flow tests at the service layer (with a recording file store, fake
//! Gemini and Recraft, and a scripted chat model), plus the few HTTP checks the harness allows
//! (it has no S3 or API keys, so every AI-edit route answers 501 after the auth check).

use http::StatusCode;
use ji_cloud_api::{
    error::ImageAiEdit as Error,
    service::{
        claude_tools::{ChatError, ChatModel, ChatRequest, ChatResponse},
        gemini::{GeminiApi, GeminiEdit, GeminiError, GeminiOutput, GeminiUsage},
        generated_image::{encode_rgba, GeneratedImage},
        image_ai_edit as service,
        image_dispatch::ImageServices,
        recraft::{RecraftApi, RecraftError, RecraftOp, RecraftOutput, RecraftResult},
        storage::{Bucket, FileStore},
    },
};
use serde_json::{json, Value};
use shared::{
    domain::{
        image::{
            ai_edit::{
                ImageAiMessageRequest, ImageAiRunStatus, ImageAiSaveRequest, ImageAiSessionId,
            },
            ImageId,
        },
        user::UserId,
    },
    media::{media_key, FileKind, MediaLibrary, PngImageFile},
};
use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use std::{
    collections::{HashMap, VecDeque},
    sync::Mutex,
    time::Duration,
};
use uuid::Uuid;

use crate::{
    fixture::Fixture,
    helpers::{initialize_server_and_get_db, LoginExt},
};

const SOURCE: &str = "3095d05e-f2c7-11ea-89c3-3b621dd74a1f";
const OTHER_IMAGE: &str = "8cca6f3a-c4bb-11eb-8edf-13c75672da8f";
const USER: &str = "1f241e1b-b537-493f-a230-075cb16315be";

fn source() -> ImageId {
    ImageId(SOURCE.parse().unwrap())
}

fn user() -> UserId {
    UserId(USER.parse().unwrap())
}

// ---------------------------------------------------------------------------------------------
// Fakes

/// Keeps files in memory and records every write.
#[derive(Default)]
struct RecordingStore {
    files: Mutex<HashMap<(Bucket, String), Vec<u8>>>,
    writes: Mutex<Vec<(&'static str, Bucket, String)>>,
}

impl RecordingStore {
    fn seed(&self, bucket: Bucket, key: &str, bytes: Vec<u8>) {
        self.files
            .lock()
            .unwrap()
            .insert((bucket, key.to_owned()), bytes);
    }

    fn writes(&self) -> Vec<(&'static str, Bucket, String)> {
        self.writes.lock().unwrap().clone()
    }

    fn has(&self, bucket: Bucket, key: &str) -> bool {
        self.files
            .lock()
            .unwrap()
            .contains_key(&(bucket, key.to_owned()))
    }
}

impl FileStore for RecordingStore {
    async fn get(&self, bucket: Bucket, key: &str) -> anyhow::Result<Vec<u8>> {
        self.files
            .lock()
            .unwrap()
            .get(&(bucket, key.to_owned()))
            .cloned()
            .ok_or_else(|| anyhow::anyhow!("no such file {key}"))
    }

    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        _content_type: &str,
    ) -> anyhow::Result<()> {
        self.writes
            .lock()
            .unwrap()
            .push(("put", bucket, key.to_owned()));
        self.seed(bucket, key, bytes);
        Ok(())
    }

    async fn delete(&self, bucket: Bucket, key: &str) -> anyhow::Result<()> {
        self.writes
            .lock()
            .unwrap()
            .push(("delete", bucket, key.to_owned()));
        self.files.lock().unwrap().remove(&(bucket, key.to_owned()));
        Ok(())
    }

    async fn presign_get(
        &self,
        _bucket: Bucket,
        key: &str,
        _expires: Duration,
        content_disposition: Option<String>,
    ) -> anyhow::Result<String> {
        Ok(format!(
            "memory://{key}{}",
            if content_disposition.is_some() {
                "?download"
            } else {
                ""
            }
        ))
    }

    fn public_url(&self, bucket: Bucket, key: &str) -> Option<String> {
        (bucket == Bucket::Media).then(|| format!("https://uploads.test/{key}"))
    }
}

/// One recorded call: the operation, the URL it was given (none for generate), and whether a URL
/// was asked for
type RecraftCall = (String, Option<String>, bool);

/// Answers with a solid 384x256 picture (transparent for remove background), or a URL when one
/// is asked for, and records each call.
#[derive(Default)]
struct FakeRecraft {
    calls: Mutex<Vec<RecraftCall>>,
    delay: Option<Duration>,
    fail: bool,
}

fn solid_png(width: u32, height: u32, alpha: u8) -> Vec<u8> {
    encode_rgba(image::RgbaImage::from_pixel(
        width,
        height,
        image::Rgba([200, 30, 30, alpha]),
    ))
    .unwrap()
    .png
}

impl RecraftApi for FakeRecraft {
    async fn run(
        &self,
        op: &RecraftOp,
        image_url: Option<&str>,
        as_url: bool,
    ) -> Result<RecraftOutput, RecraftError> {
        let n = {
            let mut calls = self.calls.lock().unwrap();
            calls.push((op.name().to_owned(), image_url.map(str::to_owned), as_url));
            calls.len()
        };
        if let Some(delay) = self.delay {
            tokio::time::sleep(delay).await;
        }
        if self.fail {
            return Err(RecraftError::Rejected(400));
        }
        let result = if as_url {
            RecraftResult::Url(format!("https://recraft.test/{n}.png"))
        } else {
            let alpha = if matches!(op, RecraftOp::RemoveBackground) {
                0
            } else {
                255
            };
            RecraftResult::Png(GeneratedImage::from_png(solid_png(384, 256, alpha)).unwrap())
        };
        Ok(RecraftOutput {
            results: vec![result],
            credits: Some(op.price_credits()),
        })
    }

    async fn download(&self, _url: &str) -> Result<GeneratedImage, RecraftError> {
        unreachable!("AI edits never download a hosted picture")
    }
}

/// What Gemini bills the fake's every call: 1300 in, 400 text and thinking, 1120 image (1K) =
/// 1,950 + 3,000 + 33,600 µ$
const GEMINI_USAGE: GeminiUsage = GeminiUsage {
    input: 1300,
    text_output: 400,
    image_output: 1120,
};
const GEMINI_COST: i64 = 38_550;

/// One recorded Gemini call: the edit and the URL it was given
type GeminiCall = (GeminiEdit, String);

/// Answers with a solid 384x256 picture (transparent when asked for), and records each call.
#[derive(Default)]
struct FakeGemini {
    calls: Mutex<Vec<GeminiCall>>,
    delay: Option<Duration>,
    fail: bool,
    /// Answer without a picture, with this finish reason
    no_image: Option<&'static str>,
    /// The result's size (default 384x256)
    result_size: Option<(u32, u32)>,
}

impl GeminiApi for FakeGemini {
    fn model(&self) -> &str {
        "gemini-nano-banana-3"
    }

    async fn edit(&self, edit: &GeminiEdit, image_url: &str) -> Result<GeminiOutput, GeminiError> {
        self.calls
            .lock()
            .unwrap()
            .push((edit.clone(), image_url.to_owned()));
        if let Some(delay) = self.delay {
            tokio::time::sleep(delay).await;
        }
        if self.fail {
            return Err(GeminiError::Rejected(400, "INVALID_ARGUMENT".into()));
        }
        if let Some(reason) = self.no_image {
            return Ok(GeminiOutput {
                image: None,
                finish_reason: Some(reason.to_owned()),
                text: None,
                usage: Some(GeminiUsage {
                    input: 1300,
                    ..GeminiUsage::default()
                }),
            });
        }
        let alpha = if edit.transparent { 0 } else { 255 };
        let (width, height) = self.result_size.unwrap_or((384, 256));
        Ok(GeminiOutput {
            image: Some(GeneratedImage::from_png(solid_png(width, height, alpha)).unwrap()),
            finish_reason: None,
            text: None,
            usage: Some(GEMINI_USAGE),
        })
    }
}

/// Both services
fn both<'a>(
    gemini: &'a FakeGemini,
    recraft: &'a FakeRecraft,
) -> ImageServices<'a, FakeGemini, FakeRecraft> {
    ImageServices {
        gemini: Some(gemini),
        recraft: Some(recraft),
    }
}

/// Answers from a script and records every request.
struct FakeChat {
    script: Mutex<VecDeque<(Option<Duration>, ChatResponse)>>,
    requests: Mutex<Vec<ChatRequest>>,
}

impl FakeChat {
    fn new(script: Vec<ChatResponse>) -> Self {
        Self::with_delays(script.into_iter().map(|r| (None, r)).collect())
    }

    fn with_delays(script: Vec<(Option<Duration>, ChatResponse)>) -> Self {
        Self {
            script: Mutex::new(script.into()),
            requests: Mutex::new(Vec::new()),
        }
    }

    fn requests(&self) -> Vec<ChatRequest> {
        self.requests.lock().unwrap().clone()
    }
}

impl ChatModel for FakeChat {
    fn model(&self) -> &str {
        "claude-sonnet-5-5"
    }

    async fn send(&self, request: &ChatRequest) -> Result<ChatResponse, ChatError> {
        self.requests.lock().unwrap().push(request.clone());
        let next = self.script.lock().unwrap().pop_front();
        match next {
            Some((delay, response)) => {
                if let Some(delay) = delay {
                    tokio::time::sleep(delay).await;
                }
                Ok(response)
            }
            None => Ok(end("Done.")),
        }
    }
}

fn tool_uses(calls: &[(&str, Value)]) -> ChatResponse {
    let mut content = vec![json!({"type": "thinking", "thinking": "", "signature": "sig"})];
    for (i, (name, input)) in calls.iter().enumerate() {
        content.push(json!({
            "type": "tool_use", "id": format!("toolu_{i}"), "name": name, "input": input
        }));
    }
    ChatResponse {
        content: Value::Array(content),
        stop_reason: "tool_use".into(),
        input_tokens: 1000,
        output_tokens: 100,
    }
}

fn end(text: &str) -> ChatResponse {
    ChatResponse {
        content: json!([{"type": "text", "text": text}]),
        stop_reason: "end_turn".into(),
        input_tokens: 1000,
        output_tokens: 100,
    }
}

// ---------------------------------------------------------------------------------------------
// Helpers

async fn setup(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> (PgPool, RecordingStore) {
    let (_app, db) = initialize_server_and_get_db(
        &[
            Fixture::User,
            Fixture::MetaKinds,
            Fixture::Image,
            Fixture::MetaImage,
        ],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let store = RecordingStore::default();
    // the source's original: 384x256, opaque
    store.seed(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            source().0,
            FileKind::ImagePng(PngImageFile::Original),
        ),
        solid_png(384, 256, 255),
    );
    (db, store)
}

/// Every column of the source's rows, and its metadata joins, as JSON text.
async fn source_snapshot(db: &PgPool) -> anyhow::Result<Vec<String>> {
    let mut out = Vec::new();
    for query in [
        "select row_to_json(t)::text from image_metadata t where id = $1",
        "select row_to_json(t)::text from image_upload t where image_id = $1",
        "select coalesce(json_agg(t order by style_id)::text, '') from image_style t where image_id = $1",
        "select coalesce(json_agg(t order by age_range_id)::text, '') from image_age_range t where image_id = $1",
        "select coalesce(json_agg(t order by affiliation_id)::text, '') from image_affiliation t where image_id = $1",
        "select coalesce(json_agg(t order by category_id)::text, '') from image_category t where image_id = $1",
        "select coalesce(json_agg(t order by tag_index)::text, '') from image_tag_join t where image_id = $1",
    ] {
        let row: (Option<String>,) = sqlx::query_as(query)
            .bind(source().0)
            .fetch_one(db)
            .await?;
        out.push(row.0.unwrap_or_default());
    }
    Ok(out)
}

fn message(text: &str, mask: Option<Vec<u8>>) -> ImageAiMessageRequest {
    ImageAiMessageRequest {
        text: text.to_owned(),
        mask_png_base64: mask.map(base64::encode),
        base_variation_id: None,
    }
}

fn save_request(
    variation: shared::domain::image::ai_edit::ImageAiVariationId,
) -> ImageAiSaveRequest {
    ImageAiSaveRequest {
        variation_id: variation,
        name: "test – AI copy".into(),
        copy_description: true,
        copy_styles_age_ranges: true,
        copy_categories: true,
        copy_tags: true,
        copy_premium: true,
    }
}

/// `?` for the service's errors (they aren't `std::error::Error`)
trait AnyErr<T> {
    fn any(self) -> anyhow::Result<T>;
}

impl<T> AnyErr<T> for Result<T, Error> {
    fn any(self) -> anyhow::Result<T> {
        self.map_err(|e| anyhow::anyhow!("{e:?}"))
    }
}

const DEADLINE: Duration = Duration::from_secs(30);

// ---------------------------------------------------------------------------------------------
// Flow tests

/// The whole flow never writes to the source: no file under its media folder, no change to its
/// rows. Saving makes a new, unpublished image with the ticked metadata and its own files.
#[sqlx::test]
async fn source_is_never_written(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let before = source_snapshot(&db).await?;

    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    assert_eq!(session.variations.len(), 1);
    let src = &session.variations[0];
    assert!(src.is_source && src.label == "Source");
    // Source is the library original itself (read from its PNG header, never copied)
    assert_eq!((src.width, src.height), (384, 256));
    assert_eq!(
        src.url,
        format!(
            "https://uploads.test/media/global/{}/original.png",
            source().0
        )
    );
    assert_eq!(session.current_variation_id, Some(src.id));

    // one change: one Gemini edit of the current picture
    let gemini = FakeGemini::default();
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[(
            "edit_image",
            json!({"instruction": "Make it a beach ball. Keep everything else the same."}),
        )]),
        end("Here's a beach ball."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("turn this into a beach ball", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert_eq!(out.run.result_variation_ids.len(), 1);
    assert_eq!(out.run.service_calls.len(), 1);
    // Gemini's billed tokens
    assert_eq!(out.run.service_cost_micro_usd, GEMINI_COST);
    // Claude: 2 requests x (1000 in x 2 + 100 out x 10) = 6,000 µ$
    assert_eq!(out.run.cost_micro_usd, GEMINI_COST + 6_000);
    assert_eq!(out.session.spend_micro_usd, GEMINI_COST + 6_000);
    assert_eq!(out.run.service_calls[0].service, "gemini");
    assert_eq!(out.run.service_calls[0].operation, "edit");
    assert!(out.run.service_calls[0]
        .summary
        .starts_with("Gemini gemini-nano-banana-3: edit from Source · 1K · 3:2 · 1 result · $"));
    // the instruction is kept for "See details"
    assert_eq!(
        out.run.service_calls[0].prompt.as_deref(),
        Some("Make it a beach ball. Keep everything else the same.")
    );
    // nothing went to Recraft; Gemini got the picture's shape and size, opaque
    assert!(recraft.calls.lock().unwrap().is_empty());
    let (edit, _) = gemini.calls.lock().unwrap()[0].clone();
    assert_eq!(edit.aspect_ratio, Some("3:2"));
    assert_eq!(edit.image_size.as_str(), "1K");
    assert!(!edit.transparent);
    assert_eq!(
        out.run.assistant_text.as_deref(),
        Some("Here's a beach ball.")
    );
    let labels: Vec<_> = out
        .session
        .variations
        .iter()
        .map(|v| v.label.clone())
        .collect();
    assert_eq!(labels, ["Source", "v1"]);
    let v1 = out.session.variations[1].clone();
    assert_eq!(out.session.current_variation_id, Some(v1.id));
    // the tool loop sent the assistant content back unchanged, thinking block included
    let second = &chat.requests()[1];
    assert_eq!(second.messages[1]["content"][0]["type"], "thinking");
    assert_eq!(second.messages[1]["content"][0]["signature"], "sig");

    // the next change builds on v1 (the current picture); a mask, if a client still sends one,
    // is ignored
    let chat = FakeChat::new(vec![
        tool_uses(&[(
            "edit_image",
            json!({"instruction": "Make it a tennis ball."}),
        )]),
        end("Done."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("make the ball a tennis ball", Some(b"ignored".to_vec())),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert!(!out.run.had_mask);
    // Gemini got URLs, never bytes: the original's public URL, then v1's presigned one
    let calls = gemini.calls.lock().unwrap().clone();
    assert_eq!(
        calls[0].1,
        format!(
            "https://uploads.test/media/global/{}/original.png",
            source().0
        )
    );
    assert!(calls[1]
        .1
        .starts_with(&format!("memory://ai-sessions/{}/", session.id.0)));
    let v2 = out.session.variations.last().unwrap().clone();
    assert_eq!(v2.label, "v2");
    assert_eq!(v2.parent_variation_id, Some(v1.id));
    // the second turn's history mentions the first, and Claude is told how v1 was made
    let content = &chat.requests()[0].messages[0]["content"];
    assert!(content[0]["text"]
        .as_str()
        .unwrap()
        .contains("turn this into a beach ball"));
    assert!(content.as_array().unwrap().iter().any(|block| block["text"]
        == "v1 was made by editing Source with this instruction:\nMake it a beach ball. Keep everything else the same."));
    // both tools were offered
    let tools: Vec<_> = chat.requests()[0]
        .tools
        .iter()
        .map(|t| t["name"].as_str().unwrap().to_owned())
        .collect();
    assert_eq!(tools, ["edit_image", "generate_image"]);
    // Claude is never shown a picture
    assert!(!chat
        .requests()
        .iter()
        .flat_map(|r| r.messages.clone())
        .flat_map(|m| m["content"].as_array().cloned().unwrap_or_default())
        .any(|block| block["type"] == "image"));

    // make current, save, remove, discard
    service::set_current(&db, source(), session.id, v1.id)
        .await
        .any()?;
    let new_id = service::save(&db, &store, source(), session.id, &save_request(v2.id))
        .await
        .any()?;
    service::remove_variation(&db, &store, source(), session.id, v1.id)
        .await
        .any()?;
    assert_ne!(new_id, source());

    // the new image: unpublished, derived from the source, metadata copied, its own files
    let row: (Option<Uuid>, Option<chrono::DateTime<chrono::Utc>>, String, String) =
        sqlx::query_as(
            "select derived_from_image_id, publish_at, name, description from image_metadata where id = $1",
        )
        .bind(new_id.0)
        .fetch_one(&db)
        .await?;
    assert_eq!(row.0, Some(source().0));
    assert!(row.1.is_none());
    assert_eq!(row.2, "test – AI copy");
    assert_eq!(row.3, "testest");
    let styles: Vec<(Uuid,)> =
        sqlx::query_as("select style_id from image_style where image_id = $1")
            .bind(new_id.0)
            .fetch_all(&db)
            .await?;
    assert_eq!(styles.len(), 1);
    let processed: (Option<bool>,) =
        sqlx::query_as("select processing_result from image_upload where image_id = $1")
            .bind(new_id.0)
            .fetch_one(&db)
            .await?;
    assert_eq!(processed.0, Some(true));
    let media_writes: Vec<_> = store
        .writes()
        .into_iter()
        .filter(|(_, bucket, _)| *bucket == Bucket::Media)
        .collect();
    assert_eq!(media_writes.len(), 3);
    assert!(media_writes.iter().all(
        |(op, _, key)| *op == "put" && key.starts_with(&format!("media/global/{}/", new_id.0))
    ));

    // it's listed as a saved copy; the session too
    let listed = service::list(&db, source()).await.any()?;
    assert_eq!(listed.sessions.len(), 1);
    assert_eq!(listed.derived_images.len(), 1);
    assert_eq!(listed.derived_images[0].id, new_id);

    service::discard(&db, &store, source(), session.id)
        .await
        .any()?;
    service::discard(&db, &store, source(), session.id)
        .await
        .any()?; // idempotent
    assert!(service::list(&db, source())
        .await
        .any()?
        .sessions
        .is_empty());
    // every session file is gone; the rows stay
    assert!(!store
        .files
        .lock()
        .unwrap()
        .keys()
        .any(|(bucket, key)| *bucket == Bucket::Processing && key.starts_with("ai-sessions/")));
    let runs: (i64,) = sqlx::query_as("select count(*) from image_ai_run where session_id = $1")
        .bind(session.id.0)
        .fetch_one(&db)
        .await?;
    assert_eq!(runs.0, 2);
    // discard deleted no library file: the original is still there
    assert!(store.has(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            source().0,
            FileKind::ImagePng(PngImageFile::Original)
        )
    ));
    // the saved image's files are untouched by discard
    assert!(store.has(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            new_id.0,
            FileKind::ImagePng(PngImageFile::Original)
        )
    ));
    // a discarded session is gone for every other route
    assert!(matches!(
        service::get_session(&db, &store, source(), session.id).await,
        Err(Error::NotFound)
    ));

    // the source: no write under its folder, rows unchanged
    let source_prefix = format!("media/global/{}/", source().0);
    assert!(!store
        .writes()
        .iter()
        .any(|(_, _, key)| key.starts_with(&source_prefix)));
    assert_eq!(source_snapshot(&db).await?, before);
    Ok(())
}

/// Source can't be removed; removing the current variation makes its parent current.
#[sqlx::test]
async fn remove_rules(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let src = session.variations[0].id;
    assert!(matches!(
        service::remove_variation(&db, &store, source(), session.id, src).await,
        Err(Error::BadRequest(_))
    ));

    let gemini = FakeGemini::default();
    let recraft = FakeRecraft::default();
    // two messages: v1 from Source, then v2 from v1 (the current picture)
    for instruction in ["first", "second"] {
        let chat = FakeChat::new(vec![
            tool_uses(&[("edit_image", json!({ "instruction": instruction }))]),
            end("ok"),
        ]);
        service::send_message(
            &db,
            &store,
            &both(&gemini, &recraft),
            &chat,
            source(),
            session.id,
            user(),
            &message("go", None),
            DEADLINE,
        )
        .await
        .any()?;
    }
    let out = service::get_session(&db, &store, source(), session.id)
        .await
        .any()?;
    let v1 = out.variations[1].clone();
    let v2 = out.variations[2].clone();
    assert_eq!(v2.parent_variation_id, Some(v1.id));
    assert_eq!(out.current_variation_id, Some(v2.id));

    service::remove_variation(&db, &store, source(), session.id, v2.id)
        .await
        .any()?;
    let now = service::get_session(&db, &store, source(), session.id)
        .await
        .any()?;
    assert_eq!(now.current_variation_id, Some(v1.id));
    // removing v1 (now current) falls back to Source
    service::remove_variation(&db, &store, source(), session.id, v1.id)
        .await
        .any()?;
    let now = service::get_session(&db, &store, source(), session.id)
        .await
        .any()?;
    assert_eq!(now.current_variation_id, Some(src));
    assert_eq!(now.variations.len(), 1);
    // a removed variation can't be saved or made current
    assert!(matches!(
        service::save(&db, &store, source(), session.id, &save_request(v1.id)).await,
        Err(Error::BadRequest(_))
    ));
    assert!(matches!(
        service::save(&db, &store, source(), session.id, &save_request(src)).await,
        Err(Error::BadRequest(_))
    ));
    assert!(matches!(
        service::set_current(&db, source(), session.id, v1.id).await,
        Err(Error::BadRequest(_))
    ));
    let mut empty_name = save_request(src);
    empty_name.name = "  ".into();
    assert!(matches!(
        service::save(&db, &store, source(), session.id, &empty_name).await,
        Err(Error::BadRequest(_))
    ));
    Ok(())
}

/// A session under another image is a 404; a GIF can't start one; deleting a source image that
/// has a session still works.
#[sqlx::test]
async fn ownership_gif_and_delete(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let other = ImageId(OTHER_IMAGE.parse()?);
    assert!(matches!(
        service::get_session(&db, &store, other, session.id).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        service::discard(&db, &store, other, session.id).await,
        Err(Error::NotFound)
    ));
    assert!(matches!(
        service::get_session(&db, &store, source(), ImageAiSessionId(Uuid::new_v4())).await,
        Err(Error::NotFound)
    ));

    // an animated GIF: a clear 400 up front
    sqlx::query("update image_upload set kind = 1 where image_id = $1")
        .bind(other.0)
        .execute(&db)
        .await?;
    assert!(matches!(
        service::start_session(&db, &store, other, user()).await,
        Err(Error::BadRequest(_))
    ));

    // what `db::image::delete` does (it's private to the crate): clear the metadata joins, then
    // delete the row; the session's foreign key must not stop it
    for table in [
        "image_style",
        "image_age_range",
        "image_affiliation",
        "image_category",
        "image_tag_join",
        "image_upload",
    ] {
        sqlx::query(sqlx::AssertSqlSafe(format!(
            "delete from {table} where image_id = $1"
        )))
        .bind(source().0)
        .execute(&db)
        .await?;
    }
    sqlx::query("delete from image_metadata where id = $1")
        .bind(source().0)
        .execute(&db)
        .await?;
    let row: (Option<Uuid>,) =
        sqlx::query_as("select source_image_id from image_ai_session where id = $1")
            .bind(session.id.0)
            .fetch_one(&db)
            .await?;
    assert_eq!(row.0, None);
    Ok(())
}

/// Cancel stops a running turn; a stale running run becomes failed ("interrupted"); a second
/// message while one runs is a 409.
#[sqlx::test]
async fn cancel_stale_and_conflict(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;

    // a slow Gemini call, cancelled while it runs: cancelled, with its listed price recorded
    let gemini = FakeGemini {
        delay: Some(Duration::from_secs(20)),
        ..Default::default()
    };
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![tool_uses(&[(
        "edit_image",
        json!({"instruction": "x"}),
    )])]);
    let go = message("go", None);
    let idle_gemini = FakeGemini::default();
    let services = both(&gemini, &recraft);
    let send = service::send_message(
        &db,
        &store,
        &services,
        &chat,
        source(),
        session.id,
        user(),
        &go,
        DEADLINE,
    );
    let cancel = async {
        loop {
            tokio::time::sleep(Duration::from_millis(200)).await;
            let running: Option<(Uuid,)> = sqlx::query_as(
                "select id from image_ai_run where session_id = $1 and status = 0 and service_calls <> '[]'",
            )
            .bind(session.id.0)
            .fetch_optional(&db)
            .await
            .unwrap();
            if let Some((run,)) = running {
                // a second message while this one runs
                let second = service::send_message(
                    &db,
                    &store,
                    &both(&idle_gemini, &recraft),
                    &FakeChat::new(vec![]),
                    source(),
                    session.id,
                    user(),
                    &message("again", None),
                    DEADLINE,
                )
                .await;
                assert!(matches!(second, Err(Error::Conflict)));
                service::cancel_run(
                    &db,
                    source(),
                    session.id,
                    shared::domain::image::ai_edit::ImageAiRunId(run),
                )
                .await
                .unwrap();
                break;
            }
        }
    };
    let started = std::time::Instant::now();
    let (out, ()) = tokio::join!(send, cancel);
    let out = out.any()?;
    assert!(started.elapsed() < Duration::from_secs(10));
    assert_eq!(out.run.status, ImageAiRunStatus::Cancelled);
    // the listed price of a 1K edit: 1500 x 1.5 + 1000 x 7.5 + 1120 x 30
    assert_eq!(out.run.service_cost_micro_usd, 43_350);
    assert!(out.run.finished_at.is_some());
    assert_eq!(out.run.result_variation_ids.len(), 0);

    // a deadline: failed, "took too long"
    let chat = FakeChat::with_delays(vec![(Some(Duration::from_secs(20)), end("late"))]);
    let out = service::send_message(
        &db,
        &store,
        &both(&idle_gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        Duration::from_millis(300),
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Failed);
    assert_eq!(out.run.error.as_deref(), Some(service::TOOK_TOO_LONG));

    // a stale running run (its request is gone): failed, interrupted, and no longer blocks
    sqlx::query(
        "insert into image_ai_run (session_id, message, status, created_at) values ($1, 'old', 0, now() - interval '10 minutes')",
    )
    .bind(session.id.0)
    .execute(&db)
    .await?;
    let now = service::get_session(&db, &store, source(), session.id)
        .await
        .any()?;
    let old = now.runs.iter().find(|r| r.message == "old").unwrap();
    assert_eq!(old.status, ImageAiRunStatus::Failed);
    assert_eq!(old.error.as_deref(), Some(service::INTERRUPTED));

    // a fresh running run blocks a new message
    sqlx::query("insert into image_ai_run (session_id, message, status) values ($1, 'busy', 0)")
        .bind(session.id.0)
        .execute(&db)
        .await?;
    let blocked = service::send_message(
        &db,
        &store,
        &both(&idle_gemini, &recraft),
        &FakeChat::new(vec![]),
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await;
    assert!(matches!(blocked, Err(Error::Conflict)));
    Ok(())
}

/// Discarding a session while a turn runs stops the turn, and leaves no session files behind.
#[sqlx::test]
async fn discard_while_running(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let gemini = FakeGemini {
        delay: Some(Duration::from_secs(20)),
        ..Default::default()
    };
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![tool_uses(&[(
        "edit_image",
        json!({"instruction": "x"}),
    )])]);
    let go = message("go", None);
    let services = both(&gemini, &recraft);
    let send = service::send_message(
        &db,
        &store,
        &services,
        &chat,
        source(),
        session.id,
        user(),
        &go,
        DEADLINE,
    );
    let discard = async {
        loop {
            tokio::time::sleep(Duration::from_millis(200)).await;
            if !gemini.calls.lock().unwrap().is_empty() {
                service::discard(&db, &store, source(), session.id)
                    .await
                    .unwrap();
                break;
            }
        }
    };
    let (out, ()) = tokio::join!(send, discard);
    let out = out.any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Cancelled);
    assert!(!store
        .files
        .lock()
        .unwrap()
        .keys()
        .any(|(bucket, key)| *bucket == Bucket::Processing && key.starts_with("ai-sessions/")));
    Ok(())
}

/// Every tool_use is answered in one message: an unknown tool and bad input with is_error, and
/// a second image in one message with is_error (one change, one image).
#[sqlx::test]
async fn tool_loop(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let gemini = FakeGemini::default();
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[
            ("inpaint", json!({"prompt": "x"})),    // no such tool
            ("edit_image", json!({"prompt": "x"})), // no instruction
            ("edit_image", json!({"instruction": "x", "variation": "v9"})), // no such version
            ("edit_image", json!({"instruction": "x"})),
            ("generate_image", json!({"prompt": "y"})), // a second image
        ]),
        end("done"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert_eq!(gemini.calls.lock().unwrap().len(), 1);
    assert!(recraft.calls.lock().unwrap().is_empty());
    assert_eq!(out.run.service_calls.len(), 1);
    assert_eq!(out.run.result_variation_ids.len(), 1);
    let requests = chat.requests();
    let results = requests[1].messages[2]["content"]
        .as_array()
        .unwrap()
        .clone();
    assert_eq!(requests[1].messages[2]["role"], "user");
    assert_eq!(results.len(), 5);
    for (i, result) in results.iter().enumerate() {
        assert_eq!(result["type"], "tool_result");
        assert_eq!(result["tool_use_id"], format!("toolu_{i}"));
    }
    let errors: Vec<bool> = results
        .iter()
        .map(|r| r["is_error"].as_bool().unwrap_or(false))
        .collect();
    assert_eq!(errors, [true, true, true, false, true]);
    assert!(results[4]["content"]
        .as_str()
        .unwrap()
        .starts_with("Only one new image per message"));

    // a Gemini failure is an is_error result, costs nothing, and the turn still finishes
    let failing = FakeGemini {
        fail: true,
        ..Default::default()
    };
    let chat = FakeChat::new(vec![
        tool_uses(&[("edit_image", json!({"instruction": "x"}))]),
        end("Gemini failed."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&failing, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert_eq!(out.run.service_cost_micro_usd, 0);
    let result = &chat.requests()[1].messages[2]["content"][0];
    assert!(result["is_error"].as_bool().unwrap());
    assert!(result["content"]
        .as_str()
        .unwrap()
        .starts_with("Gemini rejected the request (status 400, INVALID_ARGUMENT)"));

    // an answer with no picture (a safety block): is_error saying why, the billed input kept
    // (1300 x 1.5), and one retry allowed
    let blocked = FakeGemini {
        no_image: Some("IMAGE_SAFETY"),
        ..Default::default()
    };
    let chat = FakeChat::new(vec![
        tool_uses(&[("edit_image", json!({"instruction": "x"}))]),
        tool_uses(&[("edit_image", json!({"instruction": "y"}))]),
        tool_uses(&[("edit_image", json!({"instruction": "z"}))]),
        end("It wouldn't make that."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&blocked, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert_eq!(blocked.calls.lock().unwrap().len(), 2);
    assert_eq!(out.run.service_cost_micro_usd, 2 * 1_950);
    assert!(out.run.result_variation_ids.is_empty());
    let first = chat.requests()[1].messages[2]["content"][0]["content"]
        .as_str()
        .unwrap()
        .to_owned();
    assert!(first.contains("unsafe (IMAGE_SAFETY)"), "{first}");
    let third = chat.requests()[3].messages[6]["content"][0]["content"]
        .as_str()
        .unwrap()
        .to_owned();
    assert!(third.starts_with("No more tries this message"), "{third}");

    // without Recraft there is no generate tool
    let chat = FakeChat::new(vec![
        tool_uses(&[("generate_image", json!({"prompt": "a lion"}))]),
        end("ok"),
    ]);
    service::send_message(
        &db,
        &store,
        &ImageServices::<FakeGemini, FakeRecraft> {
            gemini: Some(&gemini),
            recraft: None,
        },
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    let requests = chat.requests();
    assert_eq!(requests[0].tools.len(), 1);
    assert!(!requests[0].system.contains("generate_image"));
    let result = &requests[1].messages[2]["content"][0];
    assert!(result["is_error"].as_bool().unwrap());
    assert!(recraft.calls.lock().unwrap().is_empty());

    // a refusal ends the run as failed with plain words
    let chat = FakeChat::new(vec![ChatResponse {
        content: json!([]),
        stop_reason: "refusal".into(),
        input_tokens: 10,
        output_tokens: 0,
    }]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Failed);
    assert!(out.run.error.unwrap().contains("declined"));
    Ok(())
}

/// Every edit is sized from Source, so the size never climbs (a 1K result at 9:16 is 1344 px
/// long: sized from it, the next edit went to 2K, then 4K, past what Gemini fetches). A library
/// original too big for Gemini is swapped for its resized copy; a session version too big is
/// refused without a call.
#[sqlx::test]
async fn sizes_stay_fetchable(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    // results come back bigger than Source
    let gemini = FakeGemini {
        result_size: Some((1344, 756)),
        ..Default::default()
    };
    let recraft = FakeRecraft::default();
    for instruction in ["first", "second", "third"] {
        let chat = FakeChat::new(vec![
            tool_uses(&[("edit_image", json!({ "instruction": instruction }))]),
            end("ok"),
        ]);
        let out = service::send_message(
            &db,
            &store,
            &both(&gemini, &recraft),
            &chat,
            source(),
            session.id,
            user(),
            &message("go", None),
            DEADLINE,
        )
        .await
        .any()?;
        assert_eq!(out.run.result_variation_ids.len(), 1);
    }
    let sizes: Vec<&str> = gemini
        .calls
        .lock()
        .unwrap()
        .iter()
        .map(|(edit, _)| edit.image_size.as_str())
        .collect();
    assert_eq!(sizes, ["1K", "1K", "1K"]);
    // and every version is exactly Source's size (384x256), not the 1344x756 Gemini drew
    let now = service::get_session(&db, &store, source(), session.id)
        .await
        .any()?;
    let stored: Vec<(i32, i32)> = now.variations.iter().map(|v| (v.width, v.height)).collect();
    assert_eq!(stored, [(384, 256); 4]);
    for v in now.variations.iter().filter(|v| !v.is_source) {
        let png = store
            .get(
                Bucket::Processing,
                &service::variation_key(session.id, v.id),
            )
            .await?;
        assert_eq!(&png[16..24], &[0, 0, 1, 128, 0, 0, 1, 0]);
    }

    // a session version over what Gemini fetches: refused, no call, nothing charged
    let now = service::get_session(&db, &store, source(), session.id)
        .await
        .any()?;
    let v3 = now.variations.last().unwrap().clone();
    let mut huge = solid_png(384, 256, 255);
    huge.resize(15_000_000, 0);
    store.seed(
        Bucket::Processing,
        &service::variation_key(session.id, v3.id),
        huge.clone(),
    );
    let chat = FakeChat::new(vec![
        tool_uses(&[("edit_image", json!({"instruction": "x"}))]),
        end("v3 is too big."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(gemini.calls.lock().unwrap().len(), 3);
    assert!(out.run.service_calls.is_empty());
    let result = &chat.requests()[1].messages[2]["content"][0];
    assert!(result["is_error"].as_bool().unwrap());
    assert!(result["content"]
        .as_str()
        .unwrap()
        .starts_with("v3 is 15 MB, over the 15 MB Gemini can fetch"));

    // a library original over it: Gemini gets the library's resized copy instead
    store.seed(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            source().0,
            FileKind::ImagePng(PngImageFile::Original),
        ),
        huge,
    );
    let chat = FakeChat::new(vec![
        tool_uses(&[(
            "edit_image",
            json!({"instruction": "x", "variation": "Source"}),
        )]),
        end("ok"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.result_variation_ids.len(), 1);
    let (_, url) = gemini.calls.lock().unwrap().last().unwrap().clone();
    assert_eq!(
        url,
        format!(
            "https://uploads.test/media/global/{}/resized.png",
            source().0
        )
    );
    Ok(())
}

/// A size the admin asks for ("show more of the landscape", "make it 512x512") is honoured, and
/// later versions keep it.
#[sqlx::test]
async fn asked_for_sizes(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let gemini = FakeGemini::default();
    let recraft = FakeRecraft::default();
    let mut send = |calls: Vec<(&'static str, Value)>| {
        let chat = FakeChat::new(vec![tool_uses(&calls), end("ok")]);
        let (db, store, gemini, recraft) = (&db, &store, &gemini, &recraft);
        async move {
            let out = service::send_message(
                db,
                store,
                &both(gemini, recraft),
                &chat,
                source(),
                session.id,
                user(),
                &message("go", None),
                DEADLINE,
            )
            .await
            .any()?;
            anyhow::Ok((out, chat.requests()))
        }
    };

    // twice as wide: Gemini is asked for the nearest shape (21:9), the result is exactly that size
    let (out, _) = send(vec![(
        "edit_image",
        json!({"instruction": "Extend the landscape to the left and right.", "width": 768, "height": 256}),
    )])
    .await?;
    let v1 = out.session.variations.last().unwrap();
    assert_eq!((v1.width, v1.height), (768, 256));
    assert_eq!(gemini.calls.lock().unwrap()[0].0.aspect_ratio, Some("21:9"));

    // the next edit keeps it
    let (out, _) = send(vec![("edit_image", json!({"instruction": "x"}))]).await?;
    let v2 = out.session.variations.last().unwrap();
    assert_eq!((v2.width, v2.height), (768, 256));
    assert_eq!(gemini.calls.lock().unwrap()[1].0.aspect_ratio, Some("21:9"));

    // a brand-new picture at an asked-for size
    let (out, _) = send(vec![(
        "generate_image",
        json!({"prompt": "a lion", "width": 512, "height": 512}),
    )])
    .await?;
    let v3 = out.session.variations.last().unwrap();
    assert_eq!((v3.width, v3.height), (512, 512));
    assert!(out.run.service_calls[0].summary.contains("1:1"));

    // half a size is an error the assistant sees; nothing is called
    let (out, requests) = send(vec![(
        "edit_image",
        json!({"instruction": "x", "width": 800}),
    )])
    .await?;
    assert!(out.run.service_calls.is_empty());
    let result = &requests[1].messages[2]["content"][0];
    assert!(result["is_error"].as_bool().unwrap());
    assert_eq!(gemini.calls.lock().unwrap().len(), 2);

    // the assistant is told the current size, and how to ask for another
    assert!(requests[0].system.contains("pass `width` and `height`"));
    assert!(requests[0].messages[0]["content"]
        .as_array()
        .unwrap()
        .iter()
        .any(|block| block["text"]
            .as_str()
            .is_some_and(|t| t.starts_with("The current picture is v3 (512×512 px)"))));
    Ok(())
}

/// A complete replacement goes to Recraft as text to image: no picture is sent, the shape is the
/// current picture's (or the one asked for), and the next turn is told it's a new picture.
#[sqlx::test]
async fn generate_replaces_with_recraft(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let gemini = FakeGemini::default();
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[(
            "generate_image",
            json!({"prompt": "a lion, flat vector clip-art illustration"}),
        )]),
        end("Here's a lion."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("start over: a lion instead", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert!(gemini.calls.lock().unwrap().is_empty());
    let calls = recraft.calls.lock().unwrap().clone();
    assert_eq!(calls, [("generate".to_owned(), None, false)]);
    // V4.1: 35 credits
    assert_eq!(out.run.service_cost_micro_usd, 35_000);
    let call = &out.run.service_calls[0];
    assert_eq!(
        (call.service.as_str(), call.operation.as_str()),
        ("recraft", "generate")
    );
    // 384x256: the nearest shape V4.1 draws is 3:2
    assert_eq!(call.summary, "Recraft: generate · 3:2 · 1 result · $0.035");
    let v1 = out.session.variations.last().unwrap().clone();
    assert_eq!(v1.label, "v1");
    assert_eq!(out.session.current_variation_id, Some(v1.id));

    // the next turn knows v1 is a generated picture
    let chat = FakeChat::new(vec![
        tool_uses(&[("generate_image", json!({"prompt": "a tiger"}))]),
        end("ok"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("now a wide tiger", None),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.result_variation_ids.len(), 1);
    let content = &chat.requests()[0].messages[0]["content"];
    assert!(content.as_array().unwrap().iter().any(|block| block["text"]
        == "v1 is a brand-new picture generated from this prompt:\na lion, flat vector clip-art illustration"));
    Ok(())
}

/// A transparent sticker stays transparent: Gemini is asked for a transparent background, and a
/// Recraft picture goes (as a Recraft URL) straight to remove background.
#[sqlx::test]
async fn transparent_source_keeps_transparency(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    sqlx::query("update image_metadata set size = 1 where id = $1")
        .bind(source().0)
        .execute(&db)
        .await?;
    store.seed(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            source().0,
            FileKind::ImagePng(PngImageFile::Original),
        ),
        solid_png(300, 300, 0),
    );
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    assert!(session.variations[0].has_alpha);

    // an edit: Gemini, transparent background, square
    let gemini = FakeGemini::default();
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[("edit_image", json!({"instruction": "x"}))]),
        end("ok"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    let (edit, _) = gemini.calls.lock().unwrap()[0].clone();
    assert!(edit.transparent);
    assert_eq!(edit.aspect_ratio, Some("1:1"));
    assert!(recraft.calls.lock().unwrap().is_empty());
    // fitted to Source's 300x300, still transparent
    let v1 = out.session.variations.last().unwrap();
    assert!(v1.has_alpha);
    assert_eq!((v1.width, v1.height), (300, 300));

    // a brand-new picture: Recraft generate, as a URL handed straight to remove background
    let chat = FakeChat::new(vec![
        tool_uses(&[("generate_image", json!({"prompt": "a lion sticker"}))]),
        end("ok"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &both(&gemini, &recraft),
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    let calls = recraft.calls.lock().unwrap().clone();
    assert_eq!(
        calls,
        [
            ("generate".to_owned(), None, true),
            (
                "remove_background".to_owned(),
                Some("https://recraft.test/1.png".to_owned()),
                false
            ),
        ]
    );
    assert_eq!(out.run.service_cost_micro_usd, 45_000);
    assert_eq!(out.run.result_variation_ids.len(), 1);
    let v2 = out.session.variations.last().unwrap();
    assert_eq!(v2.label, "v2");
    assert!(v2.has_alpha);
    assert_eq!((v2.width, v2.height), (300, 300));
    // a square source: Recraft drew 1:1
    assert!(out.run.service_calls[0].summary.contains("1:1"));
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// HTTP: 401 without a login, 403 without the scope, 501 when not configured

#[sqlx::test]
async fn http_auth_then_not_configured(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, _db) =
        initialize_server_and_get_db(&[Fixture::User, Fixture::Image], &[], pool_opts, conn_opts)
            .await;
    let port = app.port();
    let _join = tokio::spawn(app.run_until_stopped());
    let client = reqwest::Client::new();
    let list = format!("http://0.0.0.0:{port}/v1/image/ai-edit/sessions?sourceImageId={SOURCE}");
    let start = format!("http://0.0.0.0:{port}/v1/image/{SOURCE}/ai-edit/session");
    let message = format!(
        "http://0.0.0.0:{port}/v1/image/{SOURCE}/ai-edit/session/{}/message",
        Uuid::new_v4()
    );

    assert_eq!(
        client.get(&list).send().await?.status(),
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(
        client.post(&start).send().await?.status(),
        StatusCode::UNAUTHORIZED
    );

    assert_eq!(
        client.get(&list).login().send().await?.status(),
        StatusCode::NOT_IMPLEMENTED
    );
    assert_eq!(
        client.post(&start).login().send().await?.status(),
        StatusCode::NOT_IMPLEMENTED
    );
    // the message route takes a large body (a mask) without a 413
    let big = json!({ "text": "x", "mask_png_base64": "A".repeat(1024 * 1024) });
    assert_eq!(
        client
            .post(&message)
            .login()
            .json(&big)
            .send()
            .await?
            .status(),
        StatusCode::NOT_IMPLEMENTED
    );
    Ok(())
}

#[sqlx::test]
async fn http_forbidden_without_scope(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (app, _db) = initialize_server_and_get_db(
        &[Fixture::UserNoPerms, Fixture::Image],
        &[],
        pool_opts,
        conn_opts,
    )
    .await;
    let port = app.port();
    let _join = tokio::spawn(app.run_until_stopped());
    let list = format!("http://0.0.0.0:{port}/v1/image/ai-edit/sessions?sourceImageId={SOURCE}");
    assert_eq!(
        reqwest::Client::new()
            .get(&list)
            .login()
            .send()
            .await?
            .status(),
        StatusCode::FORBIDDEN
    );
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// Live smoke run: real Gemini, Recraft and Claude on a real sandbox library image, which the
// image service fetches by its public URL (as in production). Session files stay in memory.
// Costs about $0.05.
//
// GEMINI_API_KEY and ANTHROPIC_API_KEY come from the repo's `.env`; RECRAFT_API_KEY too, if set
// (without it the assistant can only edit). GEMINI_IMAGE_MODEL, LIVE_SOURCE_ID (a sandbox
// image, default the "eye"), LIVE_MESSAGE (e.g. "start over: a lion" to try Recraft) and
// LIVE_OUT (a folder for the results) are optional.

/// The recording store, with the sandbox uploads domain as the media bucket's public URL
struct LiveStore(RecordingStore);

impl FileStore for LiveStore {
    async fn get(&self, bucket: Bucket, key: &str) -> anyhow::Result<Vec<u8>> {
        self.0.get(bucket, key).await
    }

    async fn put(
        &self,
        bucket: Bucket,
        key: &str,
        bytes: Vec<u8>,
        content_type: &str,
    ) -> anyhow::Result<()> {
        self.0.put(bucket, key, bytes, content_type).await
    }

    async fn delete(&self, bucket: Bucket, key: &str) -> anyhow::Result<()> {
        self.0.delete(bucket, key).await
    }

    async fn presign_get(
        &self,
        bucket: Bucket,
        key: &str,
        expires: Duration,
        content_disposition: Option<String>,
    ) -> anyhow::Result<String> {
        self.0
            .presign_get(bucket, key, expires, content_disposition)
            .await
    }

    fn public_url(&self, bucket: Bucket, key: &str) -> Option<String> {
        (bucket == Bucket::Media).then(|| format!("https://uploads.sandbox.jigzi.org/{key}"))
    }
}

#[ignore = "calls the real Gemini, Recraft and Claude APIs"]
#[sqlx::test]
async fn live_smoke(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<()> {
    use ji_cloud_api::service::{claude_tools::ClaudeTools, gemini::Gemini, recraft::Recraft};
    // the keys are in the repo root's `.env` (a nearer `.env` may exist without them)
    let _ = dotenv::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../.env"));
    let gemini = Gemini::new(
        std::env::var("GEMINI_API_KEY").ok().as_deref(),
        &std::env::var("GEMINI_IMAGE_MODEL").unwrap_or_else(|_| "gemini-nano-banana-3".into()),
    )
    .expect("GEMINI_API_KEY");
    let recraft = Recraft::new(std::env::var("RECRAFT_API_KEY").ok().as_deref());
    let chat = ClaudeTools::new(
        std::env::var("ANTHROPIC_API_KEY").ok().as_deref(),
        &std::env::var("ANTHROPIC_MODEL").unwrap_or_else(|_| "claude-sonnet-5-5".into()),
    )
    .expect("ANTHROPIC_API_KEY");
    let live_id: Uuid = std::env::var("LIVE_SOURCE_ID")
        .unwrap_or_else(|_| "3ebea330-c932-11eb-a934-afbdb587b723".into())
        .parse()?;

    // the fixture image stands in for the library row (name "test"); its file is the real
    // sandbox original, at the real public URL
    let (db, store) = setup(pool_opts, conn_opts).await;
    let store = LiveStore(store);
    // the eye is a sticker
    sqlx::query(
        "update image_metadata set size = 1, name = 'eye', description = 'blue eye' where id = $1",
    )
    .bind(source().0)
    .execute(&db)
    .await?;
    let key = media_key(
        MediaLibrary::Global,
        source().0,
        FileKind::ImagePng(PngImageFile::Original),
    );
    let live_key = media_key(
        MediaLibrary::Global,
        live_id,
        FileKind::ImagePng(PngImageFile::Original),
    );
    let original = reqwest::get(format!("https://uploads.sandbox.jigzi.org/{live_key}"))
        .await?
        .bytes()
        .await?
        .to_vec();
    store.0.seed(Bucket::Media, &key, original);
    // the real original's public URL stands in for the fixture's
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    sqlx::query(
        "update image_ai_variation set storage_key = $2 where session_id = $1 and is_source",
    )
    .bind(session.id.0)
    .bind(&live_key)
    .execute(&db)
    .await?;
    let text = std::env::var("LIVE_MESSAGE").unwrap_or_else(|_| "make the iris green".to_owned());
    let out = service::send_message(
        &db,
        &store,
        &ImageServices {
            gemini: Some(&gemini),
            recraft: recraft.as_ref(),
        },
        &chat,
        source(),
        session.id,
        user(),
        &message(&text, None),
        service::TURN_DEADLINE,
    )
    .await
    .any()?;
    println!(
        "turn: status {:?}, error {:?}",
        out.run.status, out.run.error
    );
    println!("assistant: {:?}", out.run.assistant_text);
    for call in &out.run.service_calls {
        println!("  {}", call.summary);
        println!("  prompt: {:?}", call.prompt);
    }
    println!(
        "turn cost: {} (image services {})",
        out.run.cost_micro_usd, out.run.service_cost_micro_usd
    );
    if let Ok(dir) = std::env::var("LIVE_OUT") {
        for v in out.session.variations.iter().filter(|v| !v.is_source) {
            let key = format!("ai-sessions/{}/{}.png", session.id.0, v.id.0);
            std::fs::write(
                format!("{dir}/{}.png", v.label),
                store.get(Bucket::Processing, &key).await?,
            )?;
        }
    }
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert_eq!(out.run.result_variation_ids.len(), 1);
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// Live dispatch check: the real Claude, fake image services. For each message, which tool does
// the assistant pick? Edits must go to Gemini (edit_image), complete replacements to Recraft
// (generate_image). Each message is a fresh session. Costs a few cents of Claude.

#[ignore = "calls the real Claude API"]
#[sqlx::test]
async fn live_dispatch(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    use ji_cloud_api::service::claude_tools::ClaudeTools;
    let _ = dotenv::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../.env"));
    let chat = ClaudeTools::new(
        std::env::var("ANTHROPIC_API_KEY").ok().as_deref(),
        &std::env::var("ANTHROPIC_MODEL").unwrap_or_else(|_| "claude-sonnet-5-5".into()),
    )
    .expect("ANTHROPIC_API_KEY");
    let (db, store) = setup(pool_opts, conn_opts).await;
    sqlx::query(
        "update image_metadata set size = 1, name = 'eye', description = 'blue eye' where id = $1",
    )
    .bind(source().0)
    .execute(&db)
    .await?;

    let cases: &[(&str, &str)] = &[
        ("make the iris green", "edit_image"),
        ("remove the eyelashes", "edit_image"),
        ("add a small gold star above the eye", "edit_image"),
        ("make it look like a watercolor painting", "edit_image"),
        ("make it look cartoony, like a kids' sticker", "edit_image"),
        ("turn it into a cat's eye", "edit_image"),
        ("make the eye look happy", "edit_image"),
        (
            "make the picture a bit brighter and more colorful",
            "edit_image",
        ),
        (
            "start over: I want a picture of a lion instead",
            "generate_image",
        ),
        (
            "scrap this, make a completely new image of a menorah",
            "generate_image",
        ),
        (
            "forget this picture. generate a brand new one of kids playing dreidel",
            "generate_image",
        ),
        (
            "replace the whole image with a totally different one: a sunset over Jerusalem",
            "generate_image",
        ),
    ];
    let mut wrong = Vec::new();
    for (text, expected) in cases {
        let session = service::start_session(&db, &store, source(), user())
            .await
            .any()?;
        let gemini = FakeGemini::default();
        let recraft = FakeRecraft::default();
        let out = service::send_message(
            &db,
            &store,
            &both(&gemini, &recraft),
            &chat,
            source(),
            session.id,
            user(),
            &message(text, None),
            service::TURN_DEADLINE,
        )
        .await
        .any()?;
        let picked = match out.run.service_calls.first().map(|c| c.service.as_str()) {
            Some("gemini") => "edit_image",
            Some("recraft") => "generate_image",
            _ => "none",
        };
        let prompt = out
            .run
            .service_calls
            .first()
            .and_then(|c| c.prompt.clone())
            .unwrap_or_default();
        println!(
            "{} {text:?} → {picked}\n    {prompt}",
            if picked == *expected {
                "ok   "
            } else {
                "WRONG"
            }
        );
        if picked != *expected {
            wrong.push(*text);
        }
    }
    assert!(wrong.is_empty(), "dispatched wrongly: {wrong:?}");

    // sizes asked for in words or numbers, from Source (384x256): the size the version came out
    let sizes: &[(&str, fn(i32, i32) -> bool)] = &[
        ("make the iris green", |w, h| (w, h) == (384, 256)),
        ("make it 800x600", |w, h| (w, h) == (800, 600)),
        (
            "expand the image to show more of the landscape on both sides",
            |w, h| h == 256 && w > 384,
        ),
        ("make it square", |w, h| (w, h) == (384, 384)),
        ("make it twice as tall, adding sky above", |w, h| {
            w == 384 && h == 512
        }),
    ];
    let mut wrong = Vec::new();
    for (text, ok) in sizes {
        let session = service::start_session(&db, &store, source(), user())
            .await
            .any()?;
        let gemini = FakeGemini::default();
        let recraft = FakeRecraft::default();
        let out = service::send_message(
            &db,
            &store,
            &both(&gemini, &recraft),
            &chat,
            source(),
            session.id,
            user(),
            &message(text, None),
            service::TURN_DEADLINE,
        )
        .await
        .any()?;
        let v = out.session.variations.last().unwrap();
        let prompt = out
            .run
            .service_calls
            .first()
            .and_then(|c| c.prompt.clone())
            .unwrap_or_default();
        let good = !v.is_source && ok(v.width, v.height);
        println!(
            "{} {text:?} → {}×{}\n    {prompt}",
            if good { "ok   " } else { "WRONG" },
            v.width,
            v.height
        );
        if !good {
            wrong.push(*text);
        }
    }
    assert!(wrong.is_empty(), "sized wrongly: {wrong:?}");
    Ok(())
}
