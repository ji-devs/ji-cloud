//! "Edit a copy with AI": flow tests at the service layer (with a recording file store, a fake
//! Recraft and a scripted chat model), plus the few HTTP checks the harness allows (it has no
//! S3 or API keys, so every AI-edit route answers 501 after the auth check).

use http::StatusCode;
use ji_cloud_api::{
    error::ImageAiEdit as Error,
    service::{
        claude_tools::{ChatError, ChatModel, ChatRequest, ChatResponse},
        image_ai_edit as service,
        recraft::{encode_rgba, RecraftApi, RecraftError, RecraftOp, RecraftOutput},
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
}

/// Answers with solid pictures the size Recraft would, and records each call.
/// One recorded call: the operation, the input's size, and the mask's size
type RecraftCall = (String, (u32, u32), Option<(u32, u32)>);

#[derive(Default)]
struct FakeRecraft {
    calls: Mutex<Vec<RecraftCall>>,
    delay: Option<Duration>,
    fail: bool,
}

fn size_of(png: &[u8]) -> (u32, u32) {
    use image::GenericImageView;
    let image = image::load_from_memory(png).unwrap();
    (image.width(), image.height())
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
        image_png: &[u8],
        mask_png: Option<&[u8]>,
    ) -> Result<RecraftOutput, RecraftError> {
        let (w, h) = size_of(image_png);
        self.calls
            .lock()
            .unwrap()
            .push((op.name().to_owned(), (w, h), mask_png.map(size_of)));
        if let Some(delay) = self.delay {
            tokio::time::sleep(delay).await;
        }
        if self.fail {
            return Err(RecraftError::Rejected(400));
        }
        let (w, h) = match op {
            RecraftOp::Outpaint {
                left,
                right,
                top,
                bottom,
                ..
            } => (w + left + right, h + top + bottom),
            RecraftOp::CrispUpscale => (w * 4, h * 4),
            _ => (w, h),
        };
        let alpha = if matches!(op, RecraftOp::RemoveBackground) {
            0
        } else {
            255
        };
        let images = (0..op.n())
            .map(|_| {
                encode_rgba(
                    image::load_from_memory(&solid_png(w, h, alpha))
                        .unwrap()
                        .into_rgba8(),
                )
                .unwrap()
            })
            .collect();
        Ok(RecraftOutput {
            images,
            credits: Some(op.price_credits()),
        })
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
    // the source's original: 300x200, opaque
    store.seed(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            source().0,
            FileKind::ImagePng(PngImageFile::Original),
        ),
        solid_png(300, 200, 255),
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

/// A mask: white disc-ish square in the middle, on black, at `w`×`h`.
fn mask_png(w: u32, h: u32) -> Vec<u8> {
    let mut image = image::RgbaImage::from_pixel(w, h, image::Rgba([0, 0, 0, 255]));
    for x in w / 4..w * 3 / 4 {
        for y in h / 4..h * 3 / 4 {
            image.put_pixel(x, y, image::Rgba([255, 255, 255, 255]));
        }
    }
    encode_rgba(image).unwrap().png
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
    // 300x200 is under Recraft's 256 px short side: Source is fitted to the working box
    assert_eq!((src.width, src.height), (384, 256));
    assert_eq!(session.current_variation_id, Some(src.id));

    // one change: one fresh image to image generation from the current picture
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[(
            "edit_image",
            json!({"prompt": "a beach ball", "strength": 0.45}),
        )]),
        end("Here's a beach ball."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &recraft,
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
    assert_eq!(out.run.recraft_calls.len(), 1);
    // V4.1 image to image: 35 credits
    assert_eq!(out.run.recraft_cost_micro_usd, 35_000);
    // Claude: 2 requests x (1000 in x 2 + 100 out x 10) = 6,000 µ$
    assert_eq!(out.run.cost_micro_usd, 41_000);
    assert_eq!(out.session.spend_micro_usd, 41_000);
    assert!(out.run.recraft_calls[0]
        .summary
        .starts_with("Recraft: image to image from Source · strength 0.45 · 1 result"));
    // the description is kept for "Show prompt"
    assert_eq!(
        out.run.recraft_calls[0].prompt.as_deref(),
        Some("a beach ball")
    );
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

    // the next change builds on v1 (the current picture); a mask, if one is still sent, is
    // only stored with the run
    let chat = FakeChat::new(vec![
        tool_uses(&[(
            "edit_image",
            json!({"prompt": "a tennis ball", "strength": 0.3}),
        )]),
        end("Done."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &recraft,
        &chat,
        source(),
        session.id,
        user(),
        &message("make the ball a tennis ball", Some(mask_png(96, 64))),
        DEADLINE,
    )
    .await
    .any()?;
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert!(out.run.had_mask);
    // the mask is stored with the run
    assert!(store.has(
        Bucket::Processing,
        &format!("ai-sessions/{}/masks/{}.png", session.id.0, out.run.id.0)
    ));
    let calls = recraft.calls.lock().unwrap().clone();
    assert_eq!(calls[1].0, "image_to_image");
    assert_eq!(calls[1].1, (384, 256));
    assert_eq!(calls[1].2, None);
    let v2 = out.session.variations.last().unwrap().clone();
    assert_eq!(v2.label, "v2");
    assert_eq!(v2.parent_variation_id, Some(v1.id));
    // the second turn's history mentions the first, and Claude gets v1's description
    let content = &chat.requests()[0].messages[0]["content"];
    assert!(content[0]["text"]
        .as_str()
        .unwrap()
        .contains("turn this into a beach ball"));
    assert!(content
        .as_array()
        .unwrap()
        .iter()
        .any(|block| block["text"] == "The description that made v1:\na beach ball"));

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

    let recraft = FakeRecraft::default();
    // two messages: v1 from Source, then v2 from v1 (the current picture)
    for prompt in ["first", "second"] {
        let chat = FakeChat::new(vec![
            tool_uses(&[("edit_image", json!({"prompt": prompt, "strength": 0.3}))]),
            end("ok"),
        ]);
        service::send_message(
            &db,
            &store,
            &recraft,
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

    // a slow Recraft call, cancelled while it runs: cancelled, with its listed price recorded
    let recraft = FakeRecraft {
        delay: Some(Duration::from_secs(20)),
        ..Default::default()
    };
    let chat = FakeChat::new(vec![tool_uses(&[(
        "edit_image",
        json!({"prompt": "x", "strength": 0.5}),
    )])]);
    let go = message("go", None);
    let send = service::send_message(
        &db,
        &store,
        &recraft,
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
                "select id from image_ai_run where session_id = $1 and status = 0 and recraft_calls <> '[]'",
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
                    &FakeRecraft::default(),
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
    assert_eq!(out.run.recraft_cost_micro_usd, 35_000);
    assert!(out.run.finished_at.is_some());
    assert_eq!(out.run.result_variation_ids.len(), 0);

    // a deadline: failed, "took too long"
    let chat = FakeChat::with_delays(vec![(Some(Duration::from_secs(20)), end("late"))]);
    let out = service::send_message(
        &db,
        &store,
        &FakeRecraft::default(),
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
        &FakeRecraft::default(),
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
    let recraft = FakeRecraft {
        delay: Some(Duration::from_secs(20)),
        ..Default::default()
    };
    let chat = FakeChat::new(vec![tool_uses(&[(
        "edit_image",
        json!({"prompt": "x", "strength": 0.3}),
    )])]);
    let go = message("go", None);
    let send = service::send_message(
        &db,
        &store,
        &recraft,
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
            if !recraft.calls.lock().unwrap().is_empty() {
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
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[
            ("inpaint", json!({"prompt": "x"})),    // no such tool
            ("edit_image", json!({"prompt": "x"})), // no strength
            (
                "edit_image",
                json!({"prompt": "x", "strength": 0.3, "variation": "v9"}),
            ), // no such version
            ("edit_image", json!({"prompt": "x", "strength": 0.3})),
            ("edit_image", json!({"prompt": "y", "strength": 0.3})), // a second image
        ]),
        end("done"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &recraft,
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
    assert_eq!(recraft.calls.lock().unwrap().len(), 1);
    assert_eq!(out.run.recraft_calls.len(), 1);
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

    // a Recraft failure is an is_error result, costs nothing, and the turn still finishes
    let failing = FakeRecraft {
        fail: true,
        ..Default::default()
    };
    let chat = FakeChat::new(vec![
        tool_uses(&[("edit_image", json!({"prompt": "x", "strength": 0.3}))]),
        end("Recraft failed."),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &failing,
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
    assert_eq!(out.run.recraft_cost_micro_usd, 0);
    assert!(chat.requests()[1].messages[2]["content"][0]["is_error"]
        .as_bool()
        .unwrap());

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
        &recraft,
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

/// A transparent source's results get their background removed, so they stay transparent.
#[sqlx::test]
async fn transparent_source_keeps_transparency(
    pool_opts: PgPoolOptions,
    conn_opts: PgConnectOptions,
) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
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
    let recraft = FakeRecraft::default();
    let chat = FakeChat::new(vec![
        tool_uses(&[("edit_image", json!({"prompt": "x", "strength": 0.3}))]),
        end("ok"),
    ]);
    let out = service::send_message(
        &db,
        &store,
        &recraft,
        &chat,
        source(),
        session.id,
        user(),
        &message("go", None),
        DEADLINE,
    )
    .await
    .any()?;
    let ops: Vec<String> = recraft
        .calls
        .lock()
        .unwrap()
        .iter()
        .map(|c| c.0.clone())
        .collect();
    assert_eq!(ops, ["image_to_image", "remove_background"]);
    assert_eq!(out.run.recraft_cost_micro_usd, 45_000);
    assert_eq!(out.run.result_variation_ids.len(), 1);
    let v1 = out.session.variations.last().unwrap();
    assert!(v1.has_alpha);
    Ok(())
}

/// Masks: not a PNG, or over 5 MiB, is a 400 (and no run is made).
#[sqlx::test]
async fn bad_masks(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<()> {
    let (db, store) = setup(pool_opts, conn_opts).await;
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let send = |mask: Vec<u8>| {
        let db = db.clone();
        let store = &store;
        async move {
            service::send_message(
                &db,
                store,
                &FakeRecraft::default(),
                &FakeChat::new(vec![]),
                source(),
                session.id,
                user(),
                &message("go", Some(mask)),
                DEADLINE,
            )
            .await
        }
    };
    assert!(matches!(
        send(b"GIF89a not a png".to_vec()).await,
        Err(Error::BadRequest(_))
    ));
    let mut huge = mask_png(4, 4);
    huge.resize(6 * 1024 * 1024, 0);
    assert!(matches!(send(huge).await, Err(Error::BadRequest(_))));
    // the PNG signature on garbage
    let mut broken = mask_png(4, 4)[..8].to_vec();
    broken.extend_from_slice(b"garbage");
    assert!(matches!(send(broken).await, Err(Error::BadRequest(_))));
    let runs: (i64,) = sqlx::query_as("select count(*) from image_ai_run where session_id = $1")
        .bind(session.id.0)
        .fetch_one(&db)
        .await?;
    assert_eq!(runs.0, 0);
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
// Live smoke run (real Recraft and Claude, files in memory). Costs about $0.15.
//
// RECRAFT_API_KEY and ANTHROPIC_API_KEY come from the repo's `.env`.

#[ignore]
#[sqlx::test]
async fn live_smoke(pool_opts: PgPoolOptions, conn_opts: PgConnectOptions) -> anyhow::Result<()> {
    use ji_cloud_api::service::{claude_tools::ClaudeTools, recraft::Recraft};
    // the keys are in the repo root's `.env` (a nearer `.env` may exist without them)
    let _ = dotenv::from_path(concat!(env!("CARGO_MANIFEST_DIR"), "/../../.env"));
    let recraft =
        Recraft::new(std::env::var("RECRAFT_API_KEY").ok().as_deref()).expect("RECRAFT_API_KEY");
    let chat = ClaudeTools::new(
        std::env::var("ANTHROPIC_API_KEY").ok().as_deref(),
        &std::env::var("ANTHROPIC_MODEL").unwrap_or_else(|_| "claude-sonnet-5-5".into()),
    )
    .expect("ANTHROPIC_API_KEY");

    // a picture worth editing: a red ball on light blue, with green grass
    let mut picture = image::RgbaImage::from_pixel(384, 256, image::Rgba([200, 225, 255, 255]));
    for x in 0..384u32 {
        for y in 0..256u32 {
            let (dx, dy) = (x as i32 - 192, y as i32 - 122);
            if dx * dx + dy * dy < 62 * 62 {
                picture.put_pixel(x, y, image::Rgba([220, 30, 30, 255]));
            } else if y >= 220 {
                picture.put_pixel(x, y, image::Rgba([120, 180, 90, 255]));
            }
        }
    }
    let picture = match std::env::var("LIVE_IMAGE") {
        Ok(path) => std::fs::read(path)?,
        Err(_) => encode_rgba(picture).unwrap().png,
    };

    // with a custom picture, only the assistant turn runs
    if std::env::var("LIVE_IMAGE").is_err() {
        // 1. image to image, n = 1
        let op = RecraftOp::ImageToImage {
            prompt: "a striped beach ball on a light blue background".into(),
            strength: 0.5,
            n: 1,
        };
        let out = recraft
            .run(&op, &picture, None)
            .await
            .map_err(|e| anyhow::anyhow!(e))?;
        println!(
            "image_to_image: {} image(s) {}x{}, credits {:?}",
            out.images.len(),
            out.images[0].width,
            out.images[0].height,
            out.credits
        );

        // 2. inpaint with a mask
        let op = RecraftOp::Inpaint {
            prompt: "a yellow tennis ball".into(),
            n: 1,
        };
        let (mask, _) = service::images::prepare_mask(&mask_png(384, 256), 384, 256)
            .map_err(|e| anyhow::anyhow!("{e:?}"))?;
        let out = recraft
            .run(&op, &picture, Some(&mask))
            .await
            .map_err(|e| anyhow::anyhow!(e))?;
        println!(
            "inpaint: {} image(s), credits {:?}",
            out.images.len(),
            out.credits
        );
    }

    // 3. a full assistant turn, files in memory
    let (db, store) = setup(pool_opts, conn_opts).await;
    store.seed(
        Bucket::Media,
        &media_key(
            MediaLibrary::Global,
            source().0,
            FileKind::ImagePng(PngImageFile::Original),
        ),
        picture,
    );
    let session = service::start_session(&db, &store, source(), user())
        .await
        .any()?;
    let text = std::env::var("LIVE_MESSAGE").unwrap_or_else(|_| {
        "Make it look like a watercolor painting. Just one result please.".to_owned()
    });
    let out = service::send_message(
        &db,
        &store,
        &recraft,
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
    for call in &out.run.recraft_calls {
        println!("  {}", call.summary);
        println!("  prompt: {:?}", call.prompt);
    }
    if let Ok(dir) = std::env::var("LIVE_OUT") {
        for v in &out.session.variations {
            let key = format!("ai-sessions/{}/{}.png", session.id.0, v.id.0);
            if let Ok(bytes) = store.get(Bucket::Processing, &key).await {
                std::fs::write(format!("{dir}/{}.png", v.label), bytes)?;
            }
        }
    }
    println!(
        "turn cost: {} (recraft {}), session spend {}",
        out.run.cost_micro_usd, out.run.recraft_cost_micro_usd, out.session.spend_micro_usd
    );
    assert_eq!(out.run.status, ImageAiRunStatus::Done);
    assert!(!out.run.result_variation_ids.is_empty());
    Ok(())
}
