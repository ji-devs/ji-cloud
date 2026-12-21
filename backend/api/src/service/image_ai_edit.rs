//! "Edit a copy with AI" (admin images): sessions that edit a **copy** of a library image by
//! chatting with an assistant (Claude), which dispatches each change to an image service: Gemini
//! edits the picture (it sees it, by URL), Recraft generates a brand-new one when the admin wants
//! the picture replaced outright. See [`tools`].
//!
//! Pictures never pass through this API on the way to a service: each one gets a URL it fetches
//! itself (the library original's public URL, or a session file's presigned URL). Results come
//! back in the services' answers and are stored in the processing bucket.
//!
//! The one rule: the source image is never changed. A session starts by copying the source's
//! original PNG into the processing bucket as the locked "Source" variation; results are drafts
//! in the session; "Save as new image" creates a new image. No function here writes to the
//! source's `image_metadata` or `image_upload` row or to its media files.
//!
//! All the logic lives here as `pub` async functions, generic over [`GeminiApi`], [`RecraftApi`],
//! [`ChatModel`] and [`FileStore`], so it's tested with fakes; the HTTP handlers are thin
//! wrappers.
//!
//! A turn runs inside the `message` request (Cloud Run throttles CPU outside requests): the run
//! row is written as it goes, so a dropped request leaves a record that later reads mark as
//! interrupted.

use chrono::{DateTime, Utc};
use serde_json::{json, Value};
use shared::{
    domain::{
        image::{
            ai_edit::{
                format_usd, variation_label, ImageAiDerivedImage, ImageAiMessageRequest,
                ImageAiMessageResponse, ImageAiRun, ImageAiRunId, ImageAiRunStatus,
                ImageAiRunStatusResponse, ImageAiSaveRequest, ImageAiServiceCall, ImageAiSession,
                ImageAiSessionId, ImageAiSessionListResponse, ImageAiSessionStatus,
                ImageAiSessionSummary, ImageAiVariation, ImageAiVariationId, MAX_MESSAGE_CHARS,
                MAX_SAVE_NAME_CHARS,
            },
            ImageFileKind, ImageId, ImageSize,
        },
        user::UserId,
    },
    media::{media_key, FileKind, MediaLibrary, PngImageFile},
};
use sqlx::{PgConnection, PgPool};
use std::{collections::HashMap, fmt::Write as _, future::Future, time::Duration};
use tokio::time::Instant;
use uuid::Uuid;

use crate::{
    db,
    error::ImageAiEdit as Error,
    service::{
        claude_tools::{cost_micro_usd, tool_result, ChatModel, ChatRequest},
        gemini::{self, GeminiApi, GeminiEdit, ImageSize as GeminiSize},
        generated_image::{nearest_aspect_ratio, png_info, GeneratedImage},
        recraft::{RecraftApi, RecraftOp, RecraftResult, GENERATE_ASPECT_RATIOS},
        storage::{Bucket, FileStore},
    },
};

pub mod tools;

/// A `running` run older than this was interrupted (the request that ran it is gone)
pub const STALE_AFTER_SECS: i32 = 5 * 60;
/// A `running` run whose cancel was asked for this long ago, with nobody acting on it, is
/// marked cancelled
pub const CANCEL_GRACE_SECS: i32 = 10;
/// The whole turn's deadline
pub const TURN_DEADLINE: Duration = Duration::from_secs(240);
/// How often a running turn checks for a cancel
pub const CANCEL_POLL: Duration = Duration::from_secs(1);
/// How long variation URLs stay valid
pub const URL_TTL: Duration = Duration::from_hours(1);
/// Most Claude requests in one turn
pub const MAX_CLAUDE_REQUESTS: usize = 8;
/// Most earlier runs sent to the assistant as history
pub const MAX_HISTORY_RUNS: usize = 20;

/// The error for an interrupted (stale) run
pub const INTERRUPTED: &str = "Interrupted: the turn stopped before it finished.";
/// The error when the deadline passes
pub const TOOK_TOO_LONG: &str = "The turn took too long, so it was stopped.";

/// Where a variation's PNG lives in the processing bucket
#[must_use]
pub fn variation_key(session: ImageAiSessionId, variation: ImageAiVariationId) -> String {
    format!("ai-sessions/{}/{}.png", session.0, variation.0)
}

/// Where a run's mask PNG lives in the processing bucket
#[must_use]
pub fn mask_key(session: ImageAiSessionId, run: ImageAiRunId) -> String {
    format!("ai-sessions/{}/masks/{}.png", session.0, run.0)
}

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> T + Send + 'static) -> Result<T, Error> {
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| Error::InternalServerError(anyhow::anyhow!("blocking task failed: {e}")))
}

// ---------------------------------------------------------------------------------------------
// Listing and starting

/// The active sessions and saved AI copies of one image.
pub async fn list(db: &PgPool, source: ImageId) -> Result<ImageAiSessionListResponse, Error> {
    let sessions = sqlx::query!(
        r#"
select id as "id: ImageAiSessionId",
       created_at,
       updated_at,
       (select count(*) from image_ai_variation v where v.session_id = s.id and v.removed_at is null) as "variation_count!"
from image_ai_session s
where source_image_id = $1 and status = $2
order by updated_at desc
"#,
        source.0,
        ImageAiSessionStatus::Active as i16,
    )
    .fetch_all(db)
    .await?
    .into_iter()
    .map(|row| ImageAiSessionSummary {
        id: row.id,
        created_at: row.created_at,
        updated_at: row.updated_at,
        variation_count: row.variation_count,
    })
    .collect();

    let derived_images = sqlx::query!(
        r#"
select id as "id: ImageId", name, created_at, publish_at
from image_metadata
where derived_from_image_id = $1
order by created_at desc
"#,
        source.0
    )
    .fetch_all(db)
    .await?
    .into_iter()
    .map(|row| ImageAiDerivedImage {
        id: row.id,
        name: row.name,
        created_at: row.created_at,
        publish_at: row.publish_at,
    })
    .collect();

    Ok(ImageAiSessionListResponse {
        sessions,
        derived_images,
    })
}

/// Start a session. Nothing is copied or decoded: the locked "Source" version IS the source's
/// original, referenced by its media key and handed to the image services as its public URL.
/// Only the PNG header (the first bytes) is read, for its size and whether it has transparency.
pub async fn start_session<S: FileStore>(
    db: &PgPool,
    store: &S,
    source: ImageId,
    user: UserId,
) -> Result<ImageAiSession, Error> {
    let row = sqlx::query!(
        r#"
select image_upload.kind as "kind: ImageFileKind"
from image_metadata
join image_upload on image_upload.image_id = image_metadata.id
where image_metadata.id = $1 and image_upload.processing_result is true
"#,
        source.0
    )
    .fetch_optional(db)
    .await?
    .ok_or(Error::NotFound)?;
    if row.kind == ImageFileKind::Gif {
        return Err(Error::BadRequest(
            "Animated GIFs can't be edited with AI".to_owned(),
        ));
    }

    let key = media_key(
        MediaLibrary::Global,
        source.0,
        FileKind::ImagePng(PngImageFile::Original),
    );
    let (width, height, has_alpha) = match store.get_prefix(Bucket::Media, &key, 64).await {
        Ok(head) => png_info(&head).unwrap_or((0, 0, false)),
        Err(err) => {
            log::warn!("AI edit: couldn't read the source's PNG header: {err:#}");
            (0, 0, false)
        }
    };

    let session = ImageAiSessionId(Uuid::new_v4());
    let variation = ImageAiVariationId(Uuid::new_v4());
    let mut txn = db.begin().await?;
    sqlx::query!(
        "insert into image_ai_session (id, source_image_id, created_by) values ($1, $2, $3)",
        session.0,
        source.0,
        user.0,
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        r#"
insert into image_ai_variation (id, session_id, n, storage_key, is_source, has_alpha, width, height)
values ($1, $2, 0, $3, true, $4, $5, $6)
"#,
        variation.0,
        session.0,
        key,
        has_alpha,
        width as i32,
        height as i32,
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        "update image_ai_session set current_variation_id = $2 where id = $1",
        session.0,
        variation.0
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;

    load_session(db, store, session).await
}

/// Where a version's file is: Source is the library original in the media bucket (never
/// written or deleted here; older sessions kept a copy in the processing bucket), every other
/// version is in the processing bucket.
fn bucket_of(is_source: bool, storage_key: &str) -> Bucket {
    if is_source && storage_key.starts_with("media/") {
        Bucket::Media
    } else {
        Bucket::Processing
    }
}

/// A URL an image service (and the admin's browser) can fetch: the public URL for the library
/// original, a presigned one (an hour) for a session file.
async fn fetch_url<S: FileStore>(
    store: &S,
    is_source: bool,
    storage_key: &str,
) -> Result<String, Error> {
    let bucket = bucket_of(is_source, storage_key);
    if let Some(url) = store.public_url(bucket, storage_key) {
        return Ok(url);
    }
    Ok(store
        .presign_get(bucket, storage_key, URL_TTL, None)
        .await?)
}

// ---------------------------------------------------------------------------------------------
// Reading a session

struct SessionRow {
    status: ImageAiSessionStatus,
    source_image_id: Option<Uuid>,
    current_variation_id: Option<Uuid>,
}

async fn session_row(
    conn: &mut PgConnection,
    session: ImageAiSessionId,
    lock: bool,
) -> Result<Option<SessionRow>, Error> {
    // two queries rather than a dynamic `for update`, so both are checked at compile time
    let row = if lock {
        sqlx::query_as!(
            SessionRow,
            r#"
select status as "status: ImageAiSessionStatus", source_image_id, current_variation_id
from image_ai_session where id = $1 for update
"#,
            session.0
        )
        .fetch_optional(&mut *conn)
        .await?
    } else {
        sqlx::query_as!(
            SessionRow,
            r#"
select status as "status: ImageAiSessionStatus", source_image_id, current_variation_id
from image_ai_session where id = $1
"#,
            session.0
        )
        .fetch_optional(&mut *conn)
        .await?
    };
    Ok(row)
}

/// The session's row, if it belongs to `image` and is active; 404 otherwise.
async fn active_session(
    conn: &mut PgConnection,
    image: ImageId,
    session: ImageAiSessionId,
    lock: bool,
) -> Result<SessionRow, Error> {
    session_row(conn, session, lock)
        .await?
        .filter(|row| {
            row.source_image_id == Some(image.0) && row.status == ImageAiSessionStatus::Active
        })
        .ok_or(Error::NotFound)
}

/// Mark the session's stale runs: `running` for over [`STALE_AFTER_SECS`] becomes failed
/// ("interrupted"), and `running` with a cancel asked over [`CANCEL_GRACE_SECS`] ago becomes
/// cancelled (the request that ran it is gone).
pub async fn sweep_stale(conn: &mut PgConnection, session: ImageAiSessionId) -> Result<(), Error> {
    sqlx::query!(
        r#"
update image_ai_run
set status = $2, status_text = null, finished_at = now()
where session_id = $1 and status = $3
  and cancel_requested_at < now() - make_interval(secs => $4)
"#,
        session.0,
        ImageAiRunStatus::Cancelled as i16,
        ImageAiRunStatus::Running as i16,
        f64::from(CANCEL_GRACE_SECS),
    )
    .execute(&mut *conn)
    .await?;
    sqlx::query!(
        r#"
update image_ai_run
set status = $2, error = $5, status_text = null, finished_at = now()
where session_id = $1 and status = $3
  and created_at < now() - make_interval(secs => $4)
"#,
        session.0,
        ImageAiRunStatus::Failed as i16,
        ImageAiRunStatus::Running as i16,
        f64::from(STALE_AFTER_SECS),
        INTERRUPTED,
    )
    .execute(&mut *conn)
    .await?;
    Ok(())
}

/// Get a session that belongs to `image`. Marks stale runs first.
pub async fn get_session<S: FileStore>(
    db: &PgPool,
    store: &S,
    image: ImageId,
    session: ImageAiSessionId,
) -> Result<ImageAiSession, Error> {
    let mut conn = db.acquire().await?;
    active_session(&mut conn, image, session, false).await?;
    sweep_stale(&mut conn, session).await?;
    drop(conn);
    load_session(db, store, session).await
}

/// A file name for downloads: the image's name and the label, with anything awkward in a
/// header replaced.
fn download_name(image_name: &str, label: &str) -> String {
    let base: String = image_name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == ' ' {
                c
            } else {
                '_'
            }
        })
        .collect();
    let base = base.trim();
    // a name with no ASCII letters or digits (Hebrew, say) would come out as underscores
    let base = if base.chars().any(|c| c.is_ascii_alphanumeric()) {
        base
    } else {
        "image"
    };
    format!("{base}-{label}.png")
}

/// The whole session, with presigned URLs. No checks: callers check first.
#[allow(clippy::too_many_lines)]
pub async fn load_session<S: FileStore>(
    db: &PgPool,
    store: &S,
    session: ImageAiSessionId,
) -> Result<ImageAiSession, Error> {
    let row = sqlx::query!(
        r#"
select s.id as "id: ImageAiSessionId",
       s.source_image_id as "source_image_id: ImageId",
       s.status as "status: ImageAiSessionStatus",
       s.current_variation_id as "current_variation_id: ImageAiVariationId",
       s.spend_micro_usd, s.created_at, s.updated_at,
       m.name as "image_name?"
from image_ai_session s
left join image_metadata m on m.id = s.source_image_id
where s.id = $1
"#,
        session.0
    )
    .fetch_optional(db)
    .await?
    .ok_or(Error::NotFound)?;
    let image_name = row.image_name.unwrap_or_default();

    let variation_rows = sqlx::query!(
        r#"
select id as "id: ImageAiVariationId", n, is_source,
       parent_variation_id as "parent_variation_id: ImageAiVariationId",
       width, height, has_alpha, storage_key,
       created_by_run_id as "created_by_run_id: ImageAiRunId",
       saved_as_image_id as "saved_as_image_id: ImageId"
from image_ai_variation
where session_id = $1 and removed_at is null
order by n
"#,
        session.0
    )
    .fetch_all(db)
    .await?;

    let mut variations = Vec::with_capacity(variation_rows.len());
    let mut results: HashMap<ImageAiRunId, Vec<ImageAiVariationId>> = HashMap::new();
    for v in variation_rows {
        let label = variation_label(v.n);
        let url = fetch_url(store, v.is_source, &v.storage_key).await?;
        let download_url = if bucket_of(v.is_source, &v.storage_key) == Bucket::Media {
            url.clone()
        } else {
            store
                .presign_get(
                    Bucket::Processing,
                    &v.storage_key,
                    URL_TTL,
                    Some(format!(
                        "attachment; filename=\"{}\"",
                        download_name(&image_name, &label)
                    )),
                )
                .await?
        };
        if let Some(run) = v.created_by_run_id {
            results.entry(run).or_default().push(v.id);
        }
        variations.push(ImageAiVariation {
            id: v.id,
            n: v.n,
            label,
            is_source: v.is_source,
            parent_variation_id: v.parent_variation_id,
            width: v.width,
            height: v.height,
            has_alpha: v.has_alpha,
            url,
            download_url,
            created_by_run_id: v.created_by_run_id,
            saved_as_image_id: v.saved_as_image_id,
        });
    }

    let runs = sqlx::query!(
        r#"
select id as "id: ImageAiRunId", message, mask_key,
       base_variation_id as "base_variation_id: ImageAiVariationId",
       status as "status: ImageAiRunStatus", status_text, assistant_text, error,
       service_calls, service_cost_micro_usd, cost_micro_usd, created_at, finished_at
from image_ai_run
where session_id = $1
order by created_at, id
"#,
        session.0
    )
    .fetch_all(db)
    .await?
    .into_iter()
    .map(|r| ImageAiRun {
        id: r.id,
        message: r.message,
        had_mask: r.mask_key.is_some(),
        base_variation_id: r.base_variation_id,
        status: r.status,
        status_text: r.status_text,
        assistant_text: r.assistant_text,
        error: r.error,
        service_calls: serde_json::from_value(r.service_calls).unwrap_or_default(),
        service_cost_micro_usd: r.service_cost_micro_usd,
        cost_micro_usd: r.cost_micro_usd,
        result_variation_ids: results.remove(&r.id).unwrap_or_default(),
        created_at: r.created_at,
        finished_at: r.finished_at,
    })
    .collect();

    Ok(ImageAiSession {
        id: row.id,
        source_image_id: row.source_image_id,
        status: row.status,
        current_variation_id: row.current_variation_id,
        spend_micro_usd: row.spend_micro_usd,
        variations,
        runs,
        created_at: row.created_at,
        updated_at: row.updated_at,
    })
}

// ---------------------------------------------------------------------------------------------
// Variations

#[derive(Clone, Debug)]
struct VariationRow {
    id: Uuid,
    n: i32,
    is_source: bool,
    parent_variation_id: Option<Uuid>,
    width: i32,
    height: i32,
    has_alpha: bool,
    storage_key: String,
    removed_at: Option<DateTime<Utc>>,
}

impl VariationRow {
    fn label(&self) -> String {
        variation_label(self.n)
    }
}

async fn variations(
    conn: &mut PgConnection,
    session: ImageAiSessionId,
) -> Result<Vec<VariationRow>, Error> {
    Ok(sqlx::query_as!(
        VariationRow,
        r#"
select id, n, is_source, parent_variation_id, width, height, has_alpha, storage_key, removed_at
from image_ai_variation where session_id = $1 order by n
"#,
        session.0
    )
    .fetch_all(&mut *conn)
    .await?)
}

/// Make a variation current. 400 if it's removed or not in the session.
pub async fn set_current(
    db: &PgPool,
    image: ImageId,
    session: ImageAiSessionId,
    variation: ImageAiVariationId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    active_session(&mut txn, image, session, true).await?;
    let live = variations(&mut txn, session)
        .await?
        .into_iter()
        .any(|v| v.id == variation.0 && v.removed_at.is_none());
    if !live {
        return Err(Error::BadRequest(
            "That variation isn't in this session".to_owned(),
        ));
    }
    sqlx::query!(
        "update image_ai_session set current_variation_id = $2 where id = $1",
        session.0,
        variation.0
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}

/// Remove a variation: it's marked removed and its file deleted. Source can't be removed (400).
/// If it was current, its nearest live ancestor (in the end, Source) becomes current. A saved
/// image made from it is not affected: it has its own files.
pub async fn remove_variation<S: FileStore>(
    db: &PgPool,
    store: &S,
    image: ImageId,
    session: ImageAiSessionId,
    variation: ImageAiVariationId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    let row = active_session(&mut txn, image, session, true).await?;
    let all = variations(&mut txn, session).await?;
    let target = all
        .iter()
        .find(|v| v.id == variation.0 && v.removed_at.is_none())
        .ok_or(Error::NotFound)?
        .clone();
    if target.is_source {
        return Err(Error::BadRequest("Source can't be removed".to_owned()));
    }
    sqlx::query!(
        "update image_ai_variation set removed_at = now() where id = $1",
        variation.0
    )
    .execute(&mut *txn)
    .await?;
    if row.current_variation_id == Some(variation.0) {
        let by_id: HashMap<Uuid, &VariationRow> = all.iter().map(|v| (v.id, v)).collect();
        let mut next = target.parent_variation_id;
        let mut steps = 0;
        let new_current = loop {
            match next.and_then(|id| by_id.get(&id)) {
                Some(v) if v.removed_at.is_none() => break v.id,
                Some(v) if steps < all.len() => {
                    next = v.parent_variation_id;
                    steps += 1;
                }
                _ => break all.iter().find(|v| v.is_source).map_or(target.id, |v| v.id),
            }
        };
        sqlx::query!(
            "update image_ai_session set current_variation_id = $2 where id = $1",
            session.0,
            new_current
        )
        .execute(&mut *txn)
        .await?;
    } else {
        sqlx::query!(
            "update image_ai_session set updated_at = now() where id = $1",
            session.0
        )
        .execute(&mut *txn)
        .await?;
    }
    txn.commit().await?;
    if let Err(err) = store.delete(Bucket::Processing, &target.storage_key).await {
        log::warn!("AI edit: failed to delete a removed variation's file: {err:#}");
    }
    Ok(())
}

/// Discard a session: its files are deleted, its rows kept (they're the record). Idempotent for
/// a session that belongs to `image`.
pub async fn discard<S: FileStore>(
    db: &PgPool,
    store: &S,
    image: ImageId,
    session: ImageAiSessionId,
) -> Result<(), Error> {
    let mut txn = db.begin().await?;
    let row = session_row(&mut txn, session, true)
        .await?
        .filter(|row| row.source_image_id == Some(image.0))
        .ok_or(Error::NotFound)?;
    if row.status == ImageAiSessionStatus::Discarded {
        return Ok(());
    }
    sqlx::query!(
        "update image_ai_session set status = $2 where id = $1",
        session.0,
        ImageAiSessionStatus::Discarded as i16
    )
    .execute(&mut *txn)
    .await?;
    // a turn still running stops at its next check
    sqlx::query!(
        "update image_ai_run set cancel_requested_at = coalesce(cancel_requested_at, now()) where session_id = $1 and status = $2",
        session.0,
        ImageAiRunStatus::Running as i16
    )
    .execute(&mut *txn)
    .await?;
    // the library original (Source) is never deleted: only the session's own files
    let mut keys: Vec<String> = variations(&mut txn, session)
        .await?
        .into_iter()
        .filter(|v| bucket_of(v.is_source, &v.storage_key) == Bucket::Processing)
        .map(|v| v.storage_key)
        .collect();
    keys.extend(
        sqlx::query!(
            r#"select mask_key as "mask_key!" from image_ai_run where session_id = $1 and mask_key is not null"#,
            session.0
        )
        .fetch_all(&mut *txn)
        .await?
        .into_iter()
        .map(|r| r.mask_key),
    );
    txn.commit().await?;
    for key in keys {
        if let Err(err) = store.delete(Bucket::Processing, &key).await {
            log::warn!("AI edit: failed to delete a discarded session's file: {err:#}");
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// Saving

/// Save a variation as a new library image: unpublished, `derived_from_image_id = source`, the
/// ticked metadata copied from the source (read only), and its own media files under its own
/// ID. Never writes to the source's rows or files.
#[allow(clippy::too_many_lines)]
pub async fn save<S: FileStore>(
    db: &PgPool,
    store: &S,
    image: ImageId,
    session: ImageAiSessionId,
    req: &ImageAiSaveRequest,
) -> Result<ImageId, Error> {
    let name = req.name.trim().to_owned();
    if name.is_empty() {
        return Err(Error::BadRequest("The new image needs a name".to_owned()));
    }
    if name.chars().count() > MAX_SAVE_NAME_CHARS {
        return Err(Error::BadRequest(format!(
            "The name is over {MAX_SAVE_NAME_CHARS} characters"
        )));
    }

    let mut conn = db.acquire().await?;
    active_session(&mut conn, image, session, false).await?;
    let variation = variations(&mut conn, session)
        .await?
        .into_iter()
        .find(|v| v.id == req.variation_id.0)
        .ok_or_else(|| Error::BadRequest("That variation isn't in this session".to_owned()))?;
    drop(conn);
    if variation.is_source {
        return Err(Error::BadRequest(
            "Source is the original image: pick an edited variation to save".to_owned(),
        ));
    }
    if variation.removed_at.is_some() {
        return Err(Error::BadRequest("That variation was removed".to_owned()));
    }

    // the source's metadata, read only
    let source = db::image::get_one(db, image)
        .await?
        .ok_or(Error::NotFound)?;
    let size: ImageSize = source.size;

    let bytes = store
        .get(Bucket::Processing, &variation.storage_key)
        .await?;
    let (original, resized, thumbnail) = blocking(move || {
        let decoded = image::load_from_memory(&bytes)?;
        crate::image_ops::generate_images(&decoded, size)
    })
    .await??;

    let description = if req.copy_description {
        source.description.as_str()
    } else {
        ""
    };
    let is_premium = req.copy_premium && source.is_premium;

    let mut txn = db.begin().await?;
    let new_id = db::image::create(&mut txn, &name, description, is_premium, None, size).await?;
    let some = |ticked: bool| ticked.then_some(());
    db::image::update_metadata(
        &mut txn,
        new_id,
        some(req.copy_styles_age_ranges).map(|()| source.affiliations.as_slice()),
        some(req.copy_styles_age_ranges).map(|()| source.age_ranges.as_slice()),
        some(req.copy_styles_age_ranges).map(|()| source.styles.as_slice()),
        some(req.copy_categories).map(|()| source.categories.as_slice()),
        some(req.copy_tags).map(|()| source.tags.as_slice()),
    )
    .await?;
    sqlx::query!(
        "update image_metadata set derived_from_image_id = $2 where id = $1",
        new_id.0,
        image.0
    )
    .execute(&mut *txn)
    .await?;
    let files = [
        (PngImageFile::Original, original),
        (PngImageFile::Resized, resized),
        (PngImageFile::Thumbnail, thumbnail),
    ];
    let keys: Vec<String> = files
        .iter()
        .map(|(file, _)| media_key(MediaLibrary::Global, new_id.0, FileKind::ImagePng(*file)))
        .collect();
    let written: Result<(), Error> = async {
        for ((_, bytes), key) in files.into_iter().zip(&keys) {
            store.put(Bucket::Media, key, bytes, "image/png").await?;
        }
        sqlx::query!(
            "update image_upload set uploaded_at = now(), processed_at = now(), processing_result = true, kind = $2 where image_id = $1",
            new_id.0,
            ImageFileKind::Png as i16,
        )
        .execute(&mut *txn)
        .await?;
        sqlx::query!(
            "update image_ai_variation set saved_as_image_id = $2 where id = $1",
            variation.id,
            new_id.0
        )
        .execute(&mut *txn)
        .await?;
        sqlx::query!(
            "update image_ai_session set updated_at = now() where id = $1",
            session.0
        )
        .execute(&mut *txn)
        .await?;
        Ok(())
    }
    .await;
    let committed = match written {
        Ok(()) => txn.commit().await.map_err(Error::from),
        Err(err) => Err(err),
    };
    if let Err(err) = committed {
        // the new image's row is rolled back: delete its files too (only the new image's)
        for key in &keys {
            let _ = store.delete(Bucket::Media, key).await;
        }
        return Err(err);
    }
    Ok(new_id)
}

// ---------------------------------------------------------------------------------------------
// Runs

/// A run's status, for polling.
pub async fn run_status(
    db: &PgPool,
    image: ImageId,
    session: ImageAiSessionId,
    run: ImageAiRunId,
) -> Result<ImageAiRunStatusResponse, Error> {
    let mut conn = db.acquire().await?;
    active_session(&mut conn, image, session, false).await?;
    let row = sqlx::query!(
        r#"
select status as "status: ImageAiRunStatus", status_text
from image_ai_run where id = $1 and session_id = $2
"#,
        run.0,
        session.0
    )
    .fetch_optional(&mut *conn)
    .await?
    .ok_or(Error::NotFound)?;
    Ok(ImageAiRunStatusResponse {
        status: row.status,
        status_text: row.status_text,
    })
}

/// Ask a running turn to stop. The handler running it checks about every second.
pub async fn cancel_run(
    db: &PgPool,
    image: ImageId,
    session: ImageAiSessionId,
    run: ImageAiRunId,
) -> Result<(), Error> {
    let mut conn = db.acquire().await?;
    active_session(&mut conn, image, session, false).await?;
    let found = sqlx::query!(
        r#"
update image_ai_run set cancel_requested_at = coalesce(cancel_requested_at, now())
where id = $1 and session_id = $2
returning id
"#,
        run.0,
        session.0
    )
    .fetch_optional(&mut *conn)
    .await?;
    found.map(|_| ()).ok_or(Error::NotFound)
}

/// Add to a run's cost (and the session's spend), in micro-dollars. Deltas can be negative
/// (a provisional price corrected by what the service says it charged).
async fn add_cost(
    db: &PgPool,
    session: ImageAiSessionId,
    run: ImageAiRunId,
    service_delta: i64,
    claude_delta: i64,
) -> Result<(), Error> {
    if service_delta == 0 && claude_delta == 0 {
        return Ok(());
    }
    // the session row first, then the run: the same order as every other path, so two
    // transactions can't deadlock
    let mut txn = db.begin().await?;
    sqlx::query!(
        "update image_ai_session set spend_micro_usd = spend_micro_usd + $2 where id = $1",
        session.0,
        service_delta + claude_delta
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        r#"
update image_ai_run
set service_cost_micro_usd = service_cost_micro_usd + $2,
    cost_micro_usd = cost_micro_usd + $2 + $3
where id = $1
"#,
        run.0,
        service_delta,
        claude_delta
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}

async fn set_status_text(db: &PgPool, run: ImageAiRunId, text: &str) -> Result<(), Error> {
    sqlx::query!(
        "update image_ai_run set status_text = $2 where id = $1 and status = $3",
        run.0,
        text,
        ImageAiRunStatus::Running as i16
    )
    .execute(db)
    .await?;
    Ok(())
}

/// Why a turn stopped early.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Interrupt {
    Cancelled,
    TimedOut,
}

/// Whether the run was cancelled (or finished by someone else, e.g. the stale sweep).
async fn cancel_requested(db: &PgPool, run: ImageAiRunId) -> bool {
    sqlx::query!(
        r#"select (cancel_requested_at is not null or status <> $2) as "stop!" from image_ai_run where id = $1"#,
        run.0,
        ImageAiRunStatus::Running as i16
    )
    .fetch_optional(db)
    .await
    .ok()
    .flatten()
    .is_some_and(|r| r.stop)
}

/// Run `fut` unless the run is cancelled (checked every [`CANCEL_POLL`]) or the deadline passes
/// first; then `fut` is dropped.
async fn guarded<F: Future>(
    db: &PgPool,
    run: ImageAiRunId,
    deadline: Instant,
    fut: F,
) -> Result<F::Output, Interrupt> {
    tokio::pin!(fut);
    let mut tick = tokio::time::interval(CANCEL_POLL);
    loop {
        tokio::select! {
            out = &mut fut => return Ok(out),
            () = tokio::time::sleep_until(deadline) => return Err(Interrupt::TimedOut),
            _ = tick.tick() => {
                if cancel_requested(db, run).await {
                    return Err(Interrupt::Cancelled);
                }
            }
        }
    }
}

/// How a turn ended.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Outcome {
    status: ImageAiRunStatus,
    assistant_text: Option<String>,
    error: Option<String>,
}

impl Outcome {
    fn failed(error: impl Into<String>, texts: &[String]) -> Self {
        Self {
            status: ImageAiRunStatus::Failed,
            assistant_text: joined(texts),
            error: Some(error.into()),
        }
    }

    fn interrupted(interrupt: Interrupt, texts: &[String]) -> Self {
        match interrupt {
            Interrupt::Cancelled => Self {
                status: ImageAiRunStatus::Cancelled,
                assistant_text: joined(texts),
                error: None,
            },
            Interrupt::TimedOut => Self::failed(TOOK_TOO_LONG, texts),
        }
    }
}

fn joined(texts: &[String]) -> Option<String> {
    let text = texts.join("\n\n");
    if text.trim().is_empty() {
        None
    } else {
        Some(text)
    }
}

/// The image services a turn can dispatch to: Gemini always (it makes every edit), Recraft
/// when its key is configured (it generates brand-new pictures).
pub struct Services<'a, G, R> {
    /// Edits the picture
    pub gemini: &'a G,
    /// Generates a brand-new picture (and removes a generated picture's background)
    pub recraft: Option<&'a R>,
}

impl<G, R> Services<'_, G, R> {
    const fn available(&self) -> tools::Available {
        tools::Available {
            generate: self.recraft.is_some(),
        }
    }
}

/// One image-service call.
#[derive(Clone, Debug, PartialEq)]
enum Job {
    /// A Gemini edit of a picture
    Gemini(GeminiEdit),
    /// A Recraft operation (generate, or remove background on a generated picture)
    Recraft(RecraftOp),
}

impl Job {
    const fn service(&self) -> &'static str {
        match self {
            Self::Gemini(_) => "gemini",
            Self::Recraft(_) => "recraft",
        }
    }

    const fn operation(&self) -> &'static str {
        match self {
            Self::Gemini(_) => "edit",
            Self::Recraft(op) => op.name(),
        }
    }

    /// The instruction or prompt the assistant gave the service, for the calls that take one
    fn prompt(&self) -> Option<&str> {
        match self {
            Self::Gemini(edit) => Some(&edit.instruction),
            Self::Recraft(op) => op_prompt(op),
        }
    }

    fn params(&self) -> Value {
        match self {
            Self::Gemini(edit) => json!({
                "instruction": edit.instruction,
                "aspect_ratio": edit.aspect_ratio,
                "image_size": edit.image_size.as_str(),
                "transparent": edit.transparent,
            }),
            Self::Recraft(op) => params_json(op),
        }
    }

    const fn status_text(&self) -> &'static str {
        match self {
            Self::Gemini(_) => "Editing the picture…",
            Self::Recraft(RecraftOp::RemoveBackground) => "Keeping the transparent background…",
            Self::Recraft(_) => "Generating a new picture…",
        }
    }
}

/// What a call made: a picture, or (Recraft, when asked) a Recraft-hosted URL to hand to a next
/// call.
enum Produced {
    Image(GeneratedImage),
    RecraftUrl(String),
}

/// Everything one turn needs.
struct Turn<'a, S, G, R, C> {
    db: &'a PgPool,
    store: &'a S,
    services: &'a Services<'a, G, R>,
    chat: &'a C,
    session: ImageAiSessionId,
    run: ImageAiRunId,
    deadline: Instant,
    base: VariationRow,
    /// The library image the session edits a copy of
    image: ImageId,
    /// Source's width and height (0 when unknown): every Gemini edit is sized from it
    source_size: (u32, u32),
    /// The source is a transparent sticker: each result keeps a transparent background
    keep_transparency: bool,
    /// Entries in this run's `service_calls`
    service_calls: usize,
    /// New images made this turn
    edits: usize,
    /// Tool calls tried this turn (a failed one may be retried once)
    attempts: usize,
    texts: Vec<String>,
}

/// Send one message: runs one assistant turn inside this call. Once the run row exists, the
/// result is always `Ok` with the run, whatever its status (`error` says why it failed). The
/// only errors are 400 (bad text), 404 and 409 (a turn is already running).
#[allow(
    clippy::too_many_lines,
    clippy::too_many_arguments,
    clippy::cognitive_complexity
)]
pub async fn send_message<S: FileStore, G: GeminiApi, R: RecraftApi, C: ChatModel>(
    db: &PgPool,
    store: &S,
    services: &Services<'_, G, R>,
    chat: &C,
    image: ImageId,
    session: ImageAiSessionId,
    user: UserId,
    req: &ImageAiMessageRequest,
    deadline: Duration,
) -> Result<ImageAiMessageResponse, Error> {
    let text = req.text.trim().to_owned();
    if text.is_empty() {
        return Err(Error::BadRequest("Write a message first".to_owned()));
    }
    if text.chars().count() > MAX_MESSAGE_CHARS {
        return Err(Error::BadRequest(format!(
            "The message is over {MAX_MESSAGE_CHARS} characters"
        )));
    }
    // masks are no longer part of the editor: one is ignored if a client still sends it

    // the base version, before the run exists (400s)
    let mut conn = db.acquire().await?;
    let row = active_session(&mut conn, image, session, false).await?;
    let all = variations(&mut conn, session).await?;
    drop(conn);
    let base_id = req
        .base_variation_id
        .map(|id| id.0)
        .or(row.current_variation_id)
        .ok_or_else(|| Error::BadRequest("This session has no current variation".to_owned()))?;
    // a PNG's alpha channel says little (many opaque uploads have one): only a sticker whose
    // original has one keeps its transparency
    let is_sticker = sqlx::query!(
        r#"select size as "size: ImageSize" from image_metadata where id = $1"#,
        image.0
    )
    .fetch_optional(db)
    .await?
    .is_some_and(|row| row.size == ImageSize::Sticker);
    let keep_transparency = is_sticker && all.iter().any(|v| v.is_source && v.has_alpha);
    let source_size = all.iter().find(|v| v.is_source).map_or((0, 0), |v| {
        (
            u32::try_from(v.width).unwrap_or(0),
            u32::try_from(v.height).unwrap_or(0),
        )
    });
    let base = all
        .into_iter()
        .find(|v| v.id == base_id && v.removed_at.is_none())
        .ok_or_else(|| Error::BadRequest("That variation isn't in this session".to_owned()))?;
    // the run row: one turn at a time per session
    let run = ImageAiRunId(Uuid::new_v4());
    let mut txn = db.begin().await?;
    active_session(&mut txn, image, session, true).await?;
    sweep_stale(&mut txn, session).await?;
    let running = sqlx::query!(
        r#"select exists(select 1 from image_ai_run where session_id = $1 and status = $2) as "running!""#,
        session.0,
        ImageAiRunStatus::Running as i16
    )
    .fetch_one(&mut *txn)
    .await?
    .running;
    if running {
        return Err(Error::Conflict);
    }
    sqlx::query!(
        r#"
insert into image_ai_run (id, session_id, created_by, message, base_variation_id, status, status_text)
values ($1, $2, $3, $4, $5, $6, $7)
"#,
        run.0,
        session.0,
        user.0,
        text,
        base.id,
        ImageAiRunStatus::Running as i16,
        "Asking the assistant…",
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        "update image_ai_session set updated_at = now() where id = $1",
        session.0
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;

    let mut turn = Turn {
        db,
        store,
        services,
        chat,
        session,
        run,
        deadline: Instant::now() + deadline,
        base,
        image,
        source_size,
        keep_transparency,
        service_calls: 0,
        edits: 0,
        attempts: 0,
        texts: Vec::new(),
    };
    let outcome = match turn.run_turn(&text).await {
        Ok(outcome) => outcome,
        Err(err) => {
            log::warn!("AI edit: a turn failed: {err:?}");
            Outcome::failed("Something went wrong on our side.", &turn.texts)
        }
    };
    sqlx::query!(
        r#"
update image_ai_run
set status = $2, assistant_text = $3, error = $4, status_text = null, finished_at = now()
where id = $1 and status = $5
"#,
        run.0,
        outcome.status as i16,
        outcome.assistant_text,
        outcome.error,
        ImageAiRunStatus::Running as i16,
    )
    .execute(db)
    .await?;

    respond(db, store, session, run).await
}

/// The run and the session after it.
async fn respond<S: FileStore>(
    db: &PgPool,
    store: &S,
    session: ImageAiSessionId,
    run: ImageAiRunId,
) -> Result<ImageAiMessageResponse, Error> {
    let session_out = load_session(db, store, session).await?;
    let run_out = session_out
        .runs
        .iter()
        .find(|r| r.id == run)
        .cloned()
        .ok_or(Error::NotFound)?;
    Ok(ImageAiMessageResponse {
        run: run_out,
        session: session_out,
    })
}

/// A failed tool call: `Ok(Err(text))`, the text sent back to the assistant with `is_error`.
type CallResult<T> = Result<Result<Result<T, String>, Interrupt>, Error>;

impl<S: FileStore, G: GeminiApi, R: RecraftApi, C: ChatModel> Turn<'_, S, G, R, C> {
    /// The first user message, text only (Claude never sees the picture): history, what the
    /// library knows about the image, how the current version was made, and the admin's words.
    async fn first_message(&mut self, text: &str) -> Result<Value, Error> {
        let mut conn = self.db.acquire().await?;
        let all = variations(&mut conn, self.session).await?;
        drop(conn);
        let history = self.history().await?;
        let base = self.base.clone();
        let info = sqlx::query!(
            r#"
select m.name, m.description, m.size as "size: ImageSize",
       array(select st.display_name from image_style i join style st on st.id = i.style_id where i.image_id = m.id) as "styles!"
from image_ai_session s
join image_metadata m on m.id = s.source_image_id
where s.id = $1
"#,
            self.session.0
        )
        .fetch_optional(self.db)
        .await?;
        let about = match info {
            Some(info) => format!(
                "The library image: name {:?}, description {:?}, kind {}, style tags: {}.",
                info.name,
                info.description,
                match info.size {
                    ImageSize::Sticker => "sticker (a cut-out on a transparent background)",
                    ImageSize::Canvas => "background (a full scene)",
                    ImageSize::UserProfile => "profile picture",
                },
                if info.styles.is_empty() {
                    "none".to_owned()
                } else {
                    info.styles.join(", ")
                }
            ),
            None => "The library image's details aren't available.".to_owned(),
        };
        let others: Vec<String> = all
            .iter()
            .filter(|v| v.removed_at.is_none() && v.id != base.id)
            .map(VariationRow::label)
            .collect();
        let mut content = vec![json!({ "type": "text", "text": history })];
        content.push(json!({ "type": "text", "text": about }));
        content.push(json!({
            "type": "text",
            "text": format!(
                "The current picture is {}{}{}. Other versions: {}.",
                base.label(),
                if base.width > 0 {
                    format!(" ({}×{} px)", base.width, base.height)
                } else {
                    String::new()
                },
                if self.keep_transparency {
                    ", transparent background: results keep it automatically"
                } else {
                    ""
                },
                if others.is_empty() { "none".to_owned() } else { others.join(", ") },
            )
        }));
        content.push(json!({
            "type": "text",
            "text": self.how_made(&base.label()).await?,
        }));
        content.push(json!({ "type": "text", "text": format!("The admin's message:\n{text}") }));
        Ok(json!({ "role": "user", "content": content }))
    }

    /// How a version was made, in a sentence for the assistant: the call that made it and its
    /// instruction or prompt.
    async fn how_made(&self, label: &str) -> Result<String, Error> {
        let calls = sqlx::query!(
            "select service_calls from image_ai_run where session_id = $1 order by created_at desc",
            self.session.0
        )
        .fetch_all(self.db)
        .await?;
        let call = calls
            .into_iter()
            .flat_map(|row| row.service_calls.as_array().cloned().unwrap_or_default())
            .find(|call| {
                call["results"]
                    .as_array()
                    .is_some_and(|results| results.iter().any(|r| r == label))
                    && call["prompt"].is_string()
            });
        let Some(call) = call else {
            return Ok(format!(
                "{label} is the library original: you know it from the details above."
            ));
        };
        let prompt = call["prompt"].as_str().unwrap_or_default();
        let from = call["variation"].as_str().unwrap_or("an earlier version");
        Ok(
            match (call["service"].as_str(), call["operation"].as_str()) {
                (Some("gemini"), _) => {
                    format!("{label} was made by editing {from} with this instruction:\n{prompt}")
                }
                (_, Some("generate")) => {
                    format!("{label} is a brand-new picture generated from this prompt:\n{prompt}")
                }
                // older sessions: Recraft image to image from a full description
                _ => format!("The prompt that made {label}:\n{prompt}"),
            },
        )
    }

    /// Earlier turns as text: the admin's messages, the replies, one line per service call.
    async fn history(&self) -> Result<String, Error> {
        let runs = sqlx::query!(
            r#"
select message, assistant_text, error, status as "status: ImageAiRunStatus", service_calls
from image_ai_run
where session_id = $1 and id <> $2
order by created_at desc, id desc
limit $3
"#,
            self.session.0,
            self.run.0,
            MAX_HISTORY_RUNS as i64
        )
        .fetch_all(self.db)
        .await?;
        if runs.is_empty() {
            return Ok("This is the first message in this session.".to_owned());
        }
        let mut out = String::from("Earlier in this session:\n");
        for run in runs.into_iter().rev() {
            let _ = writeln!(out, "Admin: {}", run.message);
            let calls: Vec<ImageAiServiceCall> =
                serde_json::from_value(run.service_calls).unwrap_or_default();
            for call in calls {
                let _ = writeln!(out, "  [{}]", call.summary);
            }
            let reply = match run.status {
                ImageAiRunStatus::Cancelled => "(cancelled by the admin)".to_owned(),
                ImageAiRunStatus::Failed => format!(
                    "(failed: {})",
                    run.error.unwrap_or_else(|| "unknown error".to_owned())
                ),
                _ => run.assistant_text.unwrap_or_default(),
            };
            let _ = writeln!(out, "Assistant: {reply}");
        }
        Ok(out)
    }

    async fn run_turn(&mut self, text: &str) -> Result<Outcome, Error> {
        let available = self.services.available();
        let mut request = ChatRequest {
            system: tools::system_prompt(available),
            messages: vec![self.first_message(text).await?],
            tools: tools::definitions(available),
        };
        for _ in 0..MAX_CLAUDE_REQUESTS {
            set_status_text(self.db, self.run, "Asking the assistant…").await?;
            let response =
                match guarded(self.db, self.run, self.deadline, self.chat.send(&request)).await {
                    Err(interrupt) => return Ok(Outcome::interrupted(interrupt, &self.texts)),
                    Ok(Err(err)) => return Ok(Outcome::failed(err.describe(), &self.texts)),
                    Ok(Ok(response)) => response,
                };
            let claude_cost = cost_micro_usd(
                self.chat.model(),
                response.input_tokens,
                response.output_tokens,
            );
            add_cost(self.db, self.session, self.run, 0, claude_cost).await?;
            let said = response.text();
            if !said.is_empty() {
                self.texts.push(said);
            }
            match response.stop_reason.as_str() {
                "tool_use" => {
                    request.messages.push(json!({
                        "role": "assistant",
                        "content": response.content.clone(),
                    }));
                    let mut results = Vec::new();
                    for tool_use in response.tool_uses() {
                        match self.tool_call(&tool_use.name, &tool_use.input).await? {
                            Err(interrupt) => {
                                return Ok(Outcome::interrupted(interrupt, &self.texts))
                            }
                            Ok((text, is_error)) => {
                                results.push(tool_result(&tool_use.id, &text, is_error));
                            }
                        }
                    }
                    request
                        .messages
                        .push(json!({ "role": "user", "content": results }));
                }
                "end_turn" => {
                    return Ok(Outcome {
                        status: ImageAiRunStatus::Done,
                        assistant_text: joined(&self.texts),
                        error: None,
                    })
                }
                "refusal" => {
                    return Ok(Outcome::failed(
                        "The assistant declined this request.",
                        &self.texts,
                    ))
                }
                "max_tokens" => {
                    return Ok(Outcome::failed(
                        "The assistant's reply was too long and was cut off.",
                        &self.texts,
                    ))
                }
                "pause_turn" => {
                    return Ok(Outcome::failed(
                        "The assistant paused before finishing. Try again.",
                        &self.texts,
                    ))
                }
                other => {
                    log::warn!("AI edit: the assistant stopped with {other}");
                    return Ok(Outcome::failed(
                        "The assistant stopped unexpectedly.",
                        &self.texts,
                    ));
                }
            }
        }
        Ok(Outcome::failed(
            "The assistant took too many steps, so the turn was stopped.",
            &self.texts,
        ))
    }

    /// One tool call. `Ok(Ok((text, is_error)))` is the `tool_result`; `Ok(Err(_))` means the
    /// turn was cancelled or ran out of time during the call.
    async fn tool_call(
        &mut self,
        name: &str,
        input: &Value,
    ) -> Result<Result<(String, bool), Interrupt>, Error> {
        if self.edits >= tools::MAX_EDITS_PER_TURN {
            return Ok(Ok((
                "Only one new image per message: this one is done. Reply to the admin now."
                    .to_owned(),
                true,
            )));
        }
        if self.attempts >= tools::MAX_ATTEMPTS_PER_TURN {
            return Ok(Ok((
                "No more tries this message: tell the admin it didn't work and to try again."
                    .to_owned(),
                true,
            )));
        }
        let call = match tools::parse(name, input, self.services.available()) {
            Ok(call) => call,
            Err(message) => return Ok(Ok((message, true))),
        };

        let made = match call {
            tools::ToolCall::Edit {
                instruction,
                variation,
            } => {
                let from = match self.find_variation(variation.as_deref()).await? {
                    Ok(from) => from,
                    Err(message) => return Ok(Ok((message, true))),
                };
                self.attempts += 1;
                self.edit(&from, instruction)
                    .await?
                    .map(|made| made.map(|image| (from, image)))
            }
            tools::ToolCall::Generate { prompt } => {
                self.attempts += 1;
                let from = self.base.clone();
                self.generate(prompt)
                    .await?
                    .map(|made| made.map(|image| (from, image)))
            }
        };
        let (from, image) = match made {
            Err(interrupt) => return Ok(Err(interrupt)),
            Ok(Err(text)) => return Ok(Ok((text, true))),
            Ok(Ok(made)) => made,
        };
        // every version is exactly Source's size (the services draw fixed sizes)
        let (width, height) = self.source_size;
        let image = blocking(move || image.fit_to(width, height)).await??;

        let label = self.add_variation(&from, image, true).await?;
        self.edits += 1;
        self.set_results(&label).await?;
        Ok(Ok((
            format!(
                "Done: {label} (made from {}) is now the current picture.",
                from.label()
            ),
            false,
        )))
    }

    /// The version a call starts from: the base, or the live version with this label. `Ok(Err)`
    /// is the message for the assistant.
    async fn find_variation(
        &self,
        label: Option<&str>,
    ) -> Result<Result<VariationRow, String>, Error> {
        let Some(label) = label else {
            return Ok(Ok(self.base.clone()));
        };
        let mut conn = self.db.acquire().await?;
        let all = variations(&mut conn, self.session).await?;
        drop(conn);
        let live: Vec<&VariationRow> = all.iter().filter(|v| v.removed_at.is_none()).collect();
        if let Some(v) = live.iter().find(|v| v.label().eq_ignore_ascii_case(label)) {
            return Ok(Ok((*v).clone()));
        }
        let labels: Vec<String> = live.iter().map(|v| v.label()).collect();
        Ok(Err(format!(
            "There is no version called {label}. Versions: {}.",
            labels.join(", ")
        )))
    }

    /// Edit `from` with Gemini, which fetches it by URL. A transparent sticker asks for a
    /// transparent background, which comes back as a PNG with alpha.
    async fn edit(
        &mut self,
        from: &VariationRow,
        instruction: String,
    ) -> CallResult<GeneratedImage> {
        let (width, height) = self.shape_of(from);
        let edit = GeminiEdit {
            instruction,
            aspect_ratio: (width > 0 && height > 0)
                .then(|| nearest_aspect_ratio(width, height, gemini::ASPECT_RATIOS)),
            image_size: GeminiSize::for_source(self.source_size.0, self.source_size.1),
            transparent: self.keep_transparency,
        };
        let url = match self.gemini_url(from).await? {
            Ok(url) => url,
            Err(text) => return Ok(Ok(Err(text))),
        };
        Ok(
            match self
                .recorded_call(&Job::Gemini(edit), Some(&from.label()), Some(&url), false)
                .await?
            {
                Ok(Ok(Produced::Image(image))) => Ok(Ok(image)),
                Ok(Ok(Produced::RecraftUrl(_))) => Ok(Err("Gemini sent no picture.".to_owned())),
                Ok(Err(text)) => Ok(Err(text)),
                Err(interrupt) => Err(interrupt),
            },
        )
    }

    /// The URL Gemini fetches `from` by, checked against what it will fetch
    /// ([`gemini::MAX_URL_BYTES`]) by the file's size alone (nothing is read). A library original
    /// that's too big is swapped for the library's own resized copy (at most 1920×1080); a
    /// session version that's too big can't be edited (`Ok(Err)`, for the assistant).
    async fn gemini_url(&self, from: &VariationRow) -> Result<Result<String, String>, Error> {
        let bucket = bucket_of(from.is_source, &from.storage_key);
        let size = match self.store.size(bucket, &from.storage_key).await {
            Ok(size) => Some(size),
            Err(err) => {
                // Gemini answers clearly if it is too big after all
                log::warn!("AI edit: couldn't read a version's size: {err:#}");
                None
            }
        };
        if size.is_none_or(|size| size <= gemini::MAX_URL_BYTES) {
            return Ok(Ok(
                fetch_url(self.store, from.is_source, &from.storage_key).await?
            ));
        }
        let megabytes = size.unwrap_or_default() / 1_000_000;
        if bucket == Bucket::Media {
            let resized = media_key(
                MediaLibrary::Global,
                self.image.0,
                FileKind::ImagePng(PngImageFile::Resized),
            );
            log::info!(
                "AI edit: the original is {megabytes} MB, over what Gemini fetches: sending the resized copy"
            );
            return Ok(Ok(fetch_url(self.store, true, &resized).await?));
        }
        Ok(Err(format!(
            "{} is {megabytes} MB, over the 15 MB Gemini can fetch, so it can't be edited. Nothing was added: edit an earlier version instead.",
            from.label()
        )))
    }

    /// The size whose shape a service is asked for: Source's (every result is fitted to it),
    /// or `from`'s when Source's isn't known
    fn shape_of(&self, from: &VariationRow) -> (u32, u32) {
        match self.source_size {
            (0, _) | (_, 0) => (
                u32::try_from(from.width).unwrap_or(0),
                u32::try_from(from.height).unwrap_or(0),
            ),
            size => size,
        }
    }

    /// Generate a brand-new picture with Recraft, in the shape nearest Source's (nothing of the
    /// current picture is sent). For a transparent sticker the result goes, as a Recraft-hosted
    /// URL (never through here), straight to remove background.
    async fn generate(&mut self, prompt: String) -> CallResult<GeneratedImage> {
        let base = self.base.clone();
        let (width, height) = self.shape_of(&base);
        let aspect_ratio = nearest_aspect_ratio(width, height, GENERATE_ASPECT_RATIOS).to_owned();
        let job = Job::Recraft(RecraftOp::Generate {
            prompt,
            aspect_ratio,
        });
        let chain = self.keep_transparency;
        let first = match self.recorded_call(&job, None, None, chain).await? {
            Err(interrupt) => return Ok(Err(interrupt)),
            Ok(Err(text)) => return Ok(Ok(Err(text))),
            Ok(Ok(produced)) => produced,
        };
        match first {
            Produced::Image(image) => Ok(Ok(Ok(image))),
            Produced::RecraftUrl(url) => self.remove_background(&url).await,
        }
    }

    /// Remove the background of a Recraft-hosted result, trying twice: the picture it starts
    /// from is paid for and exists only at that URL.
    async fn remove_background(&mut self, url: &str) -> CallResult<GeneratedImage> {
        let job = Job::Recraft(RecraftOp::RemoveBackground);
        let mut out = self.recorded_call(&job, None, Some(url), false).await?;
        if matches!(out, Ok(Err(_))) {
            out = self.recorded_call(&job, None, Some(url), false).await?;
        }
        Ok(match out {
            Ok(Ok(Produced::Image(image))) => Ok(Ok(image)),
            Ok(Ok(Produced::RecraftUrl(_))) => Ok(Err("Recraft sent no picture.".to_owned())),
            Ok(Err(text)) => Ok(Err(text)),
            Err(interrupt) => Err(interrupt),
        })
    }

    /// The listed price of a call: the provisional cost while it runs, and the cost of one
    /// dropped by cancel or the deadline
    fn price(&self, job: &Job) -> i64 {
        match job {
            Job::Gemini(edit) => edit.price_micro_usd(gemini::prices(self.services.gemini.model())),
            Job::Recraft(op) => op.price_micro_usd(),
        }
    }

    /// The start of a call's summary line, e.g. "Gemini gemini-nano-banana-3: edit from v1"
    fn title(&self, job: &Job, from: Option<&str>) -> String {
        let what = match job {
            Job::Gemini(_) => format!("Gemini {}: edit", self.services.gemini.model()),
            Job::Recraft(op) => format!("Recraft: {}", op.human_name()),
        };
        match from {
            Some(from) => format!("{what} from {from}"),
            None => what,
        }
    }

    /// Run one service call that makes one image, recording it in the run as it goes: a
    /// provisional entry and price first (so a dropped request still records it), then the
    /// charged cost. `from` is the version it starts from (for the summary); `image_url` the
    /// picture the service fetches, if it takes one. `as_url` asks Recraft for a hosted URL.
    #[allow(clippy::too_many_lines)]
    async fn recorded_call(
        &mut self,
        job: &Job,
        from: Option<&str>,
        image_url: Option<&str>,
        as_url: bool,
    ) -> CallResult<Produced> {
        self.service_calls += 1;
        let index = self.service_calls - 1;
        let price = self.price(job);
        let title = self.title(job, from);
        let mut entry = json!({
            "service": job.service(),
            "operation": job.operation(),
            "summary": summary(&title, job, None, price, Some("not finished")),
            "cost_micro_usd": price,
            "status": "running",
            "variation": from,
            "params": job.params(),
            "prompt": job.prompt(),
        });
        sqlx::query!(
            r#"
update image_ai_run
set service_calls = service_calls || jsonb_build_array($2::jsonb),
    status_text = $3
where id = $1
"#,
            self.run.0,
            entry,
            job.status_text(),
        )
        .execute(self.db)
        .await?;
        add_cost(self.db, self.session, self.run, price, 0).await?;

        // the call itself: (what it made, or why not), what it cost, whether it may have charged
        let call = async {
            match job {
                Job::Gemini(edit) => {
                    let prices = gemini::prices(self.services.gemini.model());
                    match self
                        .services
                        .gemini
                        .edit(edit, image_url.unwrap_or_default())
                        .await
                    {
                        Err(err) => {
                            let cost = if err.may_have_charged() { price } else { 0 };
                            (Err(err.describe()), cost)
                        }
                        Ok(output) => {
                            let cost = output.cost_micro_usd(edit, prices);
                            match output.image {
                                Some(image) => (Ok(Produced::Image(image)), cost),
                                None => (Err(no_picture_text(&output)), cost),
                            }
                        }
                    }
                }
                Job::Recraft(op) => {
                    let Some(recraft) = self.services.recraft else {
                        return (Err("Recraft isn't configured".to_owned()), 0);
                    };
                    match recraft.run(op, image_url, as_url).await {
                        Err(err) => {
                            let cost = if err.may_have_charged() { price } else { 0 };
                            (Err(err.describe()), cost)
                        }
                        Ok(output) => {
                            let cost = output.cost_micro_usd(op);
                            match output.results.into_iter().next() {
                                Some(RecraftResult::Png(image)) => {
                                    (Ok(Produced::Image(image)), cost)
                                }
                                Some(RecraftResult::Url(url)) => {
                                    (Ok(Produced::RecraftUrl(url)), cost)
                                }
                                None => (Err("Recraft's answer had no picture".to_owned()), cost),
                            }
                        }
                    }
                }
            }
        };
        let result = guarded(self.db, self.run, self.deadline, call).await;

        match result {
            Err(interrupt) => {
                // it may have been charged: keep the listed price
                entry["status"] = json!("cancelled");
                entry["summary"] = json!(summary(
                    &title,
                    job,
                    None,
                    price,
                    Some(match interrupt {
                        Interrupt::Cancelled => "cancelled",
                        Interrupt::TimedOut => "stopped: out of time",
                    })
                ));
                self.replace_entry(index, &entry, 0).await?;
                Ok(Err(interrupt))
            }
            Ok((Err(why), cost)) => {
                entry["status"] = json!("failed");
                entry["cost_micro_usd"] = json!(cost);
                entry["error"] = json!(why);
                entry["summary"] = json!(summary(&title, job, None, cost, Some("failed")));
                self.replace_entry(index, &entry, cost - price).await?;
                Ok(Ok(Err(format!("{why}. Nothing was added."))))
            }
            Ok((Ok(produced), cost)) => {
                entry["status"] = json!("done");
                entry["cost_micro_usd"] = json!(cost);
                entry["summary"] = json!(summary(&title, job, Some(1), cost, None));
                self.replace_entry(index, &entry, cost - price).await?;
                Ok(Ok(Ok(produced)))
            }
        }
    }

    /// Mark this turn's calls as having made `label` (so how it was made can be found later).
    async fn set_results(&self, label: &str) -> Result<(), Error> {
        sqlx::query!(
            r#"
update image_ai_run
set service_calls = (
    select coalesce(jsonb_agg(
        case when call->>'status' = 'done' then call || jsonb_build_object('results', jsonb_build_array($2::text))
             else call end
        order by ordinality), '[]'::jsonb)
    from jsonb_array_elements(service_calls) with ordinality as t(call, ordinality)
)
where id = $1
"#,
            self.run.0,
            label,
        )
        .execute(self.db)
        .await?;
        Ok(())
    }

    async fn replace_entry(&self, index: usize, entry: &Value, delta: i64) -> Result<(), Error> {
        sqlx::query!(
            r#"
update image_ai_run
set service_calls = jsonb_set(service_calls, array[$2::text], $3::jsonb)
where id = $1
"#,
            self.run.0,
            index.to_string(),
            entry,
        )
        .execute(self.db)
        .await?;
        add_cost(self.db, self.session, self.run, delta, 0).await
    }

    /// Store a result and add it as the next variation; the first result of a call becomes
    /// current. Returns its label.
    async fn add_variation(
        &mut self,
        parent: &VariationRow,
        image: GeneratedImage,
        make_current: bool,
    ) -> Result<String, Error> {
        let id = ImageAiVariationId(Uuid::new_v4());
        let key = variation_key(self.session, id);
        let GeneratedImage {
            png,
            width,
            height,
            has_alpha,
        } = image;
        self.store
            .put(Bucket::Processing, &key, png, "image/png")
            .await?;
        let mut txn = self.db.begin().await?;
        // the session row lock keeps `n` unique and increasing
        let active = session_row(&mut txn, self.session, true)
            .await?
            .is_some_and(|row| row.status == ImageAiSessionStatus::Active);
        if !active {
            // discarded while this call ran: its file must not outlive the session
            drop(txn);
            if let Err(err) = self.store.delete(Bucket::Processing, &key).await {
                log::warn!("AI edit: failed to delete a result of a discarded session: {err:#}");
            }
            return Err(Error::NotFound);
        }
        let n = sqlx::query!(
            r#"select coalesce(max(n), 0) + 1 as "n!" from image_ai_variation where session_id = $1"#,
            self.session.0
        )
        .fetch_one(&mut *txn)
        .await?
        .n;
        sqlx::query!(
            r#"
insert into image_ai_variation (id, session_id, parent_variation_id, n, storage_key, has_alpha, width, height, created_by_run_id)
values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
"#,
            id.0,
            self.session.0,
            parent.id,
            n,
            key,
            has_alpha,
            width as i32,
            height as i32,
            self.run.0,
        )
        .execute(&mut *txn)
        .await?;
        if make_current {
            sqlx::query!(
                "update image_ai_session set current_variation_id = $2 where id = $1",
                self.session.0,
                id.0
            )
            .execute(&mut *txn)
            .await?;
        }
        txn.commit().await?;
        Ok(variation_label(n))
    }
}

/// Why Gemini answered without a picture, for the assistant (which may try again, reworded)
fn no_picture_text(output: &gemini::GeminiOutput) -> String {
    let mut text = match output.finish_reason.as_deref() {
        Some(reason)
            if reason.contains("SAFETY")
                || reason.contains("PROHIBITED")
                || reason == "BLOCKLIST" =>
        {
            format!("Gemini made no picture: it judged the request or the result unsafe ({reason})")
        }
        Some(reason) => format!("Gemini made no picture ({reason})"),
        None => "Gemini made no picture".to_owned(),
    };
    if let Some(said) = &output.text {
        let said: String = said.chars().take(300).collect();
        let _ = write!(text, ". It said: {said:?}");
    }
    text
}

/// The prompt the assistant gave Recraft, for the operations that take one
fn op_prompt(op: &RecraftOp) -> Option<&str> {
    match op {
        RecraftOp::Generate { prompt, .. }
        | RecraftOp::ImageToImage { prompt, .. }
        | RecraftOp::Inpaint { prompt, .. }
        | RecraftOp::ReplaceBackground { prompt, .. }
        | RecraftOp::Outpaint { prompt, .. } => Some(prompt),
        _ => None,
    }
}

fn params_json(op: &RecraftOp) -> Value {
    match op {
        RecraftOp::Generate {
            prompt,
            aspect_ratio,
        } => json!({ "prompt": prompt, "aspect_ratio": aspect_ratio }),
        RecraftOp::ImageToImage {
            prompt,
            strength,
            n,
        } => json!({ "prompt": prompt, "strength": strength, "n": n }),
        RecraftOp::Inpaint { prompt, n } | RecraftOp::ReplaceBackground { prompt, n } => {
            json!({ "prompt": prompt, "n": n })
        }
        RecraftOp::Outpaint {
            prompt,
            n,
            left,
            right,
            top,
            bottom,
        } => json!({
            "prompt": prompt, "n": n, "left": left, "right": right, "top": top, "bottom": bottom
        }),
        _ => json!({}),
    }
}

/// The parameters worth showing in a call's summary line, e.g. "2K · 3:2"
fn param_summary(job: &Job) -> Option<String> {
    match job {
        Job::Gemini(edit) => Some(match edit.aspect_ratio {
            Some(ratio) => format!("{} · {ratio}", edit.image_size.as_str()),
            None => edit.image_size.as_str().to_owned(),
        }),
        Job::Recraft(RecraftOp::Generate { aspect_ratio, .. }) => Some(aspect_ratio.clone()),
        Job::Recraft(RecraftOp::ImageToImage { strength, .. }) => {
            Some(format!("strength {strength:.2}"))
        }
        Job::Recraft(_) => None,
    }
}

/// One line per call, e.g. "Gemini gemini-nano-banana-3: edit from v1 · 2K · 3:2 · 1 result ·
/// $0.05"
fn summary(
    title: &str,
    job: &Job,
    results: Option<usize>,
    cost: i64,
    note: Option<&str>,
) -> String {
    let mut parts = vec![title.to_owned()];
    if let Some(params) = param_summary(job) {
        parts.push(params);
    }
    match (results, note) {
        (Some(n), _) => parts.push(format!("{n} result{}", if n == 1 { "" } else { "s" })),
        (None, Some(note)) => parts.push(note.to_owned()),
        (None, None) => {}
    }
    parts.push(format_usd(cost));
    parts.join(" · ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn summaries() {
        let edit = Job::Gemini(GeminiEdit {
            instruction: "x".into(),
            aspect_ratio: Some("3:2"),
            image_size: GeminiSize::K2,
            transparent: false,
        });
        assert_eq!(
            summary(
                "Gemini gemini-nano-banana-3: edit from v1",
                &edit,
                Some(1),
                50_000,
                None
            ),
            "Gemini gemini-nano-banana-3: edit from v1 · 2K · 3:2 · 1 result · $0.05"
        );
        let generate = Job::Recraft(RecraftOp::Generate {
            prompt: "x".into(),
            aspect_ratio: "1:1".into(),
        });
        assert_eq!(
            summary("Recraft: generate", &generate, Some(1), 35_000, None),
            "Recraft: generate · 1:1 · 1 result · $0.035"
        );
        assert_eq!(
            summary(
                "Recraft: remove background",
                &Job::Recraft(RecraftOp::RemoveBackground),
                None,
                0,
                Some("failed")
            ),
            "Recraft: remove background · failed · $0.00"
        );
    }

    #[test]
    fn no_picture_reasons() {
        let output = |reason: Option<&str>, text: Option<&str>| gemini::GeminiOutput {
            image: None,
            finish_reason: reason.map(str::to_owned),
            text: text.map(str::to_owned),
            usage: None,
        };
        assert!(no_picture_text(&output(Some("IMAGE_SAFETY"), None)).contains("unsafe"));
        assert_eq!(
            no_picture_text(&output(Some("NO_IMAGE"), Some("Try again"))),
            "Gemini made no picture (NO_IMAGE). It said: \"Try again\""
        );
        assert_eq!(
            no_picture_text(&output(None, None)),
            "Gemini made no picture"
        );
    }

    #[test]
    fn download_names() {
        assert_eq!(download_name("Beach \"ball\"", "v2"), "Beach _ball_-v2.png");
        assert_eq!(download_name("", "Source"), "image-Source.png");
        assert_eq!(download_name("כדור", "v1"), "image-v1.png");
    }
}
