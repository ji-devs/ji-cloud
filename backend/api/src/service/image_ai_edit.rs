//! "Edit a copy with AI" (admin images): sessions that edit a **copy** of a library image with
//! Recraft, chatting with an assistant.
//!
//! The one rule: the source image is never changed. A session starts by copying the source's
//! original PNG into the processing bucket as the locked "Source" variation; results are drafts
//! in the session; "Save as new image" creates a new image. No function here writes to the
//! source's `image_metadata` or `image_upload` row or to its media files.
//!
//! All the logic lives here as `pub` async functions, generic over [`RecraftApi`], [`ChatModel`]
//! and [`FileStore`], so it's tested with fakes; the HTTP handlers are thin wrappers.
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
                ImageAiMessageResponse, ImageAiRecraftCall, ImageAiRun, ImageAiRunId,
                ImageAiRunStatus, ImageAiRunStatusResponse, ImageAiSaveRequest, ImageAiSession,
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
        recraft::{png_info, RecraftApi, RecraftError, RecraftImage, RecraftOp, RecraftResult},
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
/// original, referenced by its media key and handed to Recraft as its public URL. Only the
/// PNG header (the first bytes) is read, for its size and whether it has transparency.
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

    // what Recraft takes (nothing resizes the original any more): say so up front
    if width > 0 && height > 0 {
        let (short, long) = (width.min(height), width.max(height));
        if short < 256 || long > 4096 || u64::from(width) * u64::from(height) > 16_000_000 {
            return Err(Error::BadRequest(format!(
                "This image is {width}×{height} px. Recraft only edits images from 256 to 4096 px a side, up to 16 megapixels."
            )));
        }
    }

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

/// A URL Recraft (and the admin's browser) can fetch: the public URL for the library original,
/// a presigned one (an hour) for a session file.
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
       recraft_calls, recraft_cost_micro_usd, cost_micro_usd, created_at, finished_at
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
        recraft_calls: serde_json::from_value(r.recraft_calls).unwrap_or_default(),
        recraft_cost_micro_usd: r.recraft_cost_micro_usd,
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
/// (a provisional price corrected by the charged credits).
async fn add_cost(
    db: &PgPool,
    session: ImageAiSessionId,
    run: ImageAiRunId,
    recraft_delta: i64,
    claude_delta: i64,
) -> Result<(), Error> {
    if recraft_delta == 0 && claude_delta == 0 {
        return Ok(());
    }
    // the session row first, then the run: the same order as every other path, so two
    // transactions can't deadlock
    let mut txn = db.begin().await?;
    sqlx::query!(
        "update image_ai_session set spend_micro_usd = spend_micro_usd + $2 where id = $1",
        session.0,
        recraft_delta + claude_delta
    )
    .execute(&mut *txn)
    .await?;
    sqlx::query!(
        r#"
update image_ai_run
set recraft_cost_micro_usd = recraft_cost_micro_usd + $2,
    cost_micro_usd = cost_micro_usd + $2 + $3
where id = $1
"#,
        run.0,
        recraft_delta,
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

/// Everything one turn needs.
struct Turn<'a, S, R, C> {
    db: &'a PgPool,
    store: &'a S,
    recraft: &'a R,
    chat: &'a C,
    session: ImageAiSessionId,
    run: ImageAiRunId,
    deadline: Instant,
    base: VariationRow,
    /// The source has transparency: each result gets its background removed to keep it
    keep_transparency: bool,
    /// Entries in this run's `recraft_calls`
    recraft_calls: usize,
    /// New images made this turn
    edits: usize,
    /// `edit_image` calls tried this turn (a failed one may be retried once)
    attempts: usize,
    texts: Vec<String>,
}

/// Send one message: runs one assistant turn inside this call. Once the run row exists, the
/// result is always `Ok` with the run, whatever its status (`error` says why it failed). The
/// only errors are 400 (bad text or mask), 404 and 409 (a turn is already running).
#[allow(clippy::too_many_lines, clippy::cognitive_complexity)]
pub async fn send_message<S: FileStore, R: RecraftApi, C: ChatModel>(
    db: &PgPool,
    store: &S,
    recraft: &R,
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
        recraft,
        chat,
        session,
        run,
        deadline: Instant::now() + deadline,
        base,
        keep_transparency,
        recraft_calls: 0,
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

impl<S: FileStore, R: RecraftApi, C: ChatModel> Turn<'_, S, R, C> {
    /// The first user message, text only (Claude never sees the picture): history, what the
    /// library knows about the image, the prompt that made the current version, and the admin's
    /// words.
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
            "text": match self.description_of(&base.label()).await? {
                Some(description) => format!(
                    "The prompt that made {}:\n{description}",
                    base.label()
                ),
                None => format!(
                    "{} has no prompt yet (it's the library original): describe it from the details above.",
                    base.label()
                ),
            }
        }));
        content.push(json!({ "type": "text", "text": format!("The admin's message:\n{text}") }));
        Ok(json!({ "role": "user", "content": content }))
    }

    /// The description (Recraft prompt) that made a version, if one did
    async fn description_of(&self, label: &str) -> Result<Option<String>, Error> {
        let calls = sqlx::query!(
            "select recraft_calls from image_ai_run where session_id = $1 order by created_at desc",
            self.session.0
        )
        .fetch_all(self.db)
        .await?;
        Ok(calls
            .into_iter()
            .flat_map(|row| row.recraft_calls.as_array().cloned().unwrap_or_default())
            .find(|call| {
                call["results"]
                    .as_array()
                    .is_some_and(|results| results.iter().any(|r| r == label))
                    && call["prompt"].is_string()
            })
            .and_then(|call| call["prompt"].as_str().map(str::to_owned)))
    }

    /// Earlier turns as text: the admin's messages, the replies, one line per Recraft call.
    async fn history(&self) -> Result<String, Error> {
        let runs = sqlx::query!(
            r#"
select message, assistant_text, error, status as "status: ImageAiRunStatus", recraft_calls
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
            let calls: Vec<ImageAiRecraftCall> =
                serde_json::from_value(run.recraft_calls).unwrap_or_default();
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
        let mut request = ChatRequest {
            system: tools::SYSTEM_PROMPT.to_owned(),
            messages: vec![self.first_message(text).await?],
            tools: tools::definitions(),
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
        let call = match tools::parse(name, input) {
            Ok(call) => call,
            Err(message) => return Ok(Ok((message, true))),
        };

        // the version to start from
        let mut conn = self.db.acquire().await?;
        let all = variations(&mut conn, self.session).await?;
        drop(conn);
        let live: Vec<&VariationRow> = all.iter().filter(|v| v.removed_at.is_none()).collect();
        let from = match &call.variation {
            None => self.base.clone(),
            Some(label) => {
                if let Some(v) = live.iter().find(|v| v.label().eq_ignore_ascii_case(label)) {
                    (*v).clone()
                } else {
                    let labels: Vec<String> = live.iter().map(|v| v.label()).collect();
                    return Ok(Ok((
                        format!(
                            "There is no version called {label}. Versions: {}.",
                            labels.join(", ")
                        ),
                        true,
                    )));
                }
            }
        };
        self.attempts += 1;

        let from_url = fetch_url(self.store, from.is_source, &from.storage_key).await?;
        // a transparent source: image to image drops transparency, so its result goes (as a
        // Recraft-hosted URL, never through here) straight to remove background
        let chain = self.keep_transparency;
        let first = match self
            .recorded_call(&call.op, &from.label(), &from_url, chain)
            .await?
        {
            Err(interrupt) => return Ok(Err(interrupt)),
            Ok(Err(text)) => return Ok(Ok((text, true))),
            Ok(Ok(result)) => result,
        };
        let image = match first {
            RecraftResult::Png(image) => image,
            RecraftResult::Url(url) => match self.remove_background(&from.label(), &url).await? {
                Err(interrupt) => return Ok(Err(interrupt)),
                Ok(Err(text)) => return Ok(Ok((text, true))),
                Ok(Ok(RecraftResult::Png(image))) => image,
                Ok(Ok(RecraftResult::Url(_))) => {
                    return Ok(Ok(("Recraft sent no picture.".to_owned(), true)))
                }
            },
        };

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

    /// Remove the background of a Recraft-hosted result, trying twice: the image to image result
    /// it starts from is paid for and exists only at that URL.
    async fn remove_background(
        &mut self,
        from: &str,
        url: &str,
    ) -> Result<Result<Result<RecraftResult, String>, Interrupt>, Error> {
        let first = self
            .recorded_call(&RecraftOp::RemoveBackground, from, url, false)
            .await?;
        match first {
            Ok(Err(_)) => {
                self.recorded_call(&RecraftOp::RemoveBackground, from, url, false)
                    .await
            }
            other => Ok(other),
        }
    }

    /// Run one Recraft call that makes one image, recording it in the run as it goes: a
    /// provisional entry and price first (so a dropped request still records it), then the
    /// charged cost. `Ok(Err(text))` is a failure to tell the assistant.
    async fn recorded_call(
        &mut self,
        op: &RecraftOp,
        from: &str,
        image_url: &str,
        as_url: bool,
    ) -> Result<Result<Result<RecraftResult, String>, Interrupt>, Error> {
        self.recraft_calls += 1;
        let index = self.recraft_calls - 1;
        let price = op.price_micro_usd();
        let mut entry = json!({
            "operation": op.name(),
            "summary": summary(op, from, None, price, Some("not finished")),
            "cost_micro_usd": price,
            "status": "running",
            "variation": from,
            "params": params_json(op),
            "prompt": op_prompt(op),
        });
        sqlx::query!(
            r#"
update image_ai_run
set recraft_calls = recraft_calls || jsonb_build_array($2::jsonb),
    status_text = $3
where id = $1
"#,
            self.run.0,
            entry,
            match op {
                RecraftOp::RemoveBackground => "Keeping the transparent background…".to_owned(),
                _ => "Generating the new image…".to_owned(),
            },
        )
        .execute(self.db)
        .await?;
        add_cost(self.db, self.session, self.run, price, 0).await?;

        let result = guarded(
            self.db,
            self.run,
            self.deadline,
            self.recraft.run(op, image_url, as_url),
        )
        .await;

        let output = match result {
            Err(interrupt) => {
                // it may have been charged: keep the listed price
                entry["status"] = json!("cancelled");
                entry["summary"] = json!(summary(
                    op,
                    from,
                    None,
                    price,
                    Some(match interrupt {
                        Interrupt::Cancelled => "cancelled",
                        Interrupt::TimedOut => "stopped: out of time",
                    })
                ));
                self.replace_entry(index, &entry, 0).await?;
                return Ok(Err(interrupt));
            }
            Ok(Err(err)) => {
                let cost = if err.may_have_charged() { price } else { 0 };
                entry["status"] = json!("failed");
                entry["cost_micro_usd"] = json!(cost);
                entry["error"] = json!(err.describe());
                entry["summary"] = json!(summary(op, from, None, cost, Some("failed")));
                self.replace_entry(index, &entry, cost - price).await?;
                return Ok(Ok(Err(recraft_error_text(&err))));
            }
            Ok(Ok(output)) => output,
        };

        let cost = output.cost_micro_usd(op);
        if let Some(result) = output.results.into_iter().next() {
            entry["status"] = json!("done");
            entry["cost_micro_usd"] = json!(cost);
            entry["summary"] = json!(summary(op, from, Some(1), cost, None));
            self.replace_entry(index, &entry, cost - price).await?;
            Ok(Ok(Ok(result)))
        } else {
            entry["status"] = json!("failed");
            entry["cost_micro_usd"] = json!(cost);
            entry["summary"] = json!(summary(op, from, None, cost, Some("failed")));
            self.replace_entry(index, &entry, cost - price).await?;
            Ok(Ok(Err("Recraft's answer had no picture.".to_owned())))
        }
    }

    /// Mark this turn's calls as having made `label` (so its description can be found later).
    async fn set_results(&self, label: &str) -> Result<(), Error> {
        sqlx::query!(
            r#"
update image_ai_run
set recraft_calls = (
    select coalesce(jsonb_agg(
        case when call->>'status' = 'done' then call || jsonb_build_object('results', jsonb_build_array($2::text))
             else call end
        order by ordinality), '[]'::jsonb)
    from jsonb_array_elements(recraft_calls) with ordinality as t(call, ordinality)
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
set recraft_calls = jsonb_set(recraft_calls, array[$2::text], $3::jsonb)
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
        image: RecraftImage,
        make_current: bool,
    ) -> Result<String, Error> {
        let id = ImageAiVariationId(Uuid::new_v4());
        let key = variation_key(self.session, id);
        let RecraftImage {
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

fn recraft_error_text(err: &RecraftError) -> String {
    format!("{}. Nothing was added.", err.describe())
}

/// The prompt the assistant gave Recraft, for the operations that take one
fn op_prompt(op: &RecraftOp) -> Option<&str> {
    match op {
        RecraftOp::ImageToImage { prompt, .. }
        | RecraftOp::Inpaint { prompt, .. }
        | RecraftOp::ReplaceBackground { prompt, .. }
        | RecraftOp::Outpaint { prompt, .. } => Some(prompt),
        _ => None,
    }
}

fn params_json(op: &RecraftOp) -> Value {
    match op {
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

/// One line per call, e.g. "Recraft: image to image from Source · strength 0.45 · 2 results ·
/// $0.08"
fn summary(
    op: &RecraftOp,
    from: &str,
    results: Option<usize>,
    cost: i64,
    note: Option<&str>,
) -> String {
    let mut parts = vec![format!("Recraft: {} from {from}", op.human_name())];
    if let Some(params) = tools::param_summary(op) {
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
        let op = RecraftOp::ImageToImage {
            prompt: "x".into(),
            strength: 0.45,
            n: 2,
        };
        assert_eq!(
            summary(&op, "Source", Some(2), 80_000, None),
            "Recraft: image to image from Source · strength 0.45 · 2 results · $0.08"
        );
        assert_eq!(
            summary(&RecraftOp::EraseRegion, "v2", Some(1), 2_000, None),
            "Recraft: erase region from v2 · 1 result · $0.002"
        );
        assert_eq!(
            summary(&RecraftOp::RemoveBackground, "v1", None, 0, Some("failed")),
            "Recraft: remove background from v1 · failed · $0.00"
        );
    }

    #[test]
    fn download_names() {
        assert_eq!(download_name("Beach \"ball\"", "v2"), "Beach _ball_-v2.png");
        assert_eq!(download_name("", "Source"), "image-Source.png");
        assert_eq!(download_name("כדור", "v1"), "image-v1.png");
    }
}
