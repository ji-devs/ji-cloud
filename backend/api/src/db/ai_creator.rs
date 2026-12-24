//! AI Creator: uploaded sources and build jobs. Every lookup filters by the user.

use chrono::{DateTime, Utc};
use shared::domain::{
    ai_creator::AiCreatorJobId,
    jig::{assess_review::AssessReviewBrief, JigId},
    user::UserId,
};
use sqlx::{types::Json, PgConnection, PgPool};
use uuid::Uuid;

/// Sources are kept this many days (unless an unfinished job uses them)
const SOURCE_DAYS: i32 = 7;
/// How long one `advance` may hold a job
const LEASE_SECONDS: f64 = 240.0;
/// A job older than this counts as finished when cleaning up sources
const JOB_DAYS: i32 = 30;

/// A stored source
#[derive(Debug, Clone)]
pub struct StoredSource {
    /// Its id
    pub id: Uuid,
    /// The file name or page title
    pub name: String,
    /// `pdf`, `text` or `link`
    pub kind: String,
    /// The PDF bytes
    pub bytes: Option<Vec<u8>>,
    /// The extracted text
    pub text: String,
    /// Pages of a PDF
    pub pages: Option<i32>,
}

/// Store a source and clean up old ones.
#[allow(clippy::too_many_arguments)]
pub async fn insert_source(
    pool: &PgPool,
    user_id: UserId,
    name: &str,
    kind: &str,
    mime: &str,
    bytes: Option<&[u8]>,
    text: &str,
    pages: Option<i32>,
) -> sqlx::Result<Uuid> {
    cleanup_sources(pool).await?;
    let row = sqlx::query!(
        //language=SQL
        r#"
insert into ai_creator_source (user_id, name, kind, mime, bytes, text, pages)
values ($1, $2, $3, $4, $5, $6, $7)
returning id
"#,
        user_id.0,
        name,
        kind,
        mime,
        bytes,
        text,
        pages,
    )
    .fetch_one(pool)
    .await?;
    Ok(row.id)
}

/// Delete sources older than [`SOURCE_DAYS`] unless an unfinished job uses them (a job older
/// than [`JOB_DAYS`] counts as finished).
pub async fn cleanup_sources(pool: &PgPool) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
delete from ai_creator_source s
where s.created_at < now() - make_interval(days => $1)
  and not exists (
    select 1 from ai_creator_job j
    where s.id = any(j.source_ids)
      and coalesce((j.state->>'done')::boolean, false) = false
      and j.created_at > now() - make_interval(days => $2)
  )
"#,
        SOURCE_DAYS,
        JOB_DAYS,
    )
    .execute(pool)
    .await?;
    Ok(())
}

/// The user's sources with these ids (missing or someone else's are left out), in the order
/// asked for. The PDF bytes are read only `with_bytes`.
pub async fn get_sources(
    pool: &PgPool,
    user_id: UserId,
    ids: &[Uuid],
    with_bytes: bool,
) -> sqlx::Result<Vec<StoredSource>> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
select id, name, kind, case when $3 then bytes end as "bytes?", text, pages
from ai_creator_source
where user_id = $1 and id = any($2)
"#,
        user_id.0,
        ids,
        with_bytes,
    )
    .fetch_all(pool)
    .await?;
    let mut sources: Vec<StoredSource> = rows
        .into_iter()
        .map(|row| StoredSource {
            id: row.id,
            name: row.name,
            kind: row.kind,
            bytes: row.bytes,
            text: row.text,
            pages: row.pages,
        })
        .collect();
    sources.sort_by_key(|s| ids.iter().position(|id| *id == s.id));
    Ok(sources)
}

/// The total PDF bytes of the user's sources with these ids, and how many of them exist.
pub async fn source_totals(
    pool: &PgPool,
    user_id: UserId,
    ids: &[Uuid],
) -> sqlx::Result<(i64, i64)> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select coalesce(sum(octet_length(bytes)), 0)::bigint as "pdf_bytes!", count(*) as "count!"
from ai_creator_source
where user_id = $1 and id = any($2)
"#,
        user_id.0,
        ids,
    )
    .fetch_one(pool)
    .await?;
    Ok((row.pdf_bytes, row.count))
}

/// The id and name of every age range
pub async fn age_ranges(pool: &PgPool) -> sqlx::Result<Vec<(Uuid, String)>> {
    let rows = sqlx::query!(r#"select id, display_name from age_range order by "index""#)
        .fetch_all(pool)
        .await?;
    Ok(rows.into_iter().map(|r| (r.id, r.display_name)).collect())
}

/// A job row
#[derive(Debug, Clone)]
pub struct JobRow {
    /// The job
    pub id: AiCreatorJobId,
    /// The JIG being built
    pub jig_id: JigId,
    /// The brief
    pub brief: AssessReviewBrief,
    /// The sources
    pub source_ids: Vec<Uuid>,
    /// The state (see `service::ai_creator::JobState`)
    pub state: serde_json::Value,
}

/// Create a job.
pub async fn create_job(
    conn: &mut PgConnection,
    user_id: UserId,
    jig_id: JigId,
    brief: &AssessReviewBrief,
    state: &serde_json::Value,
) -> sqlx::Result<AiCreatorJobId> {
    let row = sqlx::query!(
        //language=SQL
        r#"
insert into ai_creator_job (user_id, jig_id, brief, source_ids, state)
values ($1, $2, $3, $4, $5)
returning id
"#,
        user_id.0,
        jig_id.0,
        Json(brief) as _,
        &brief.source_ids,
        state,
    )
    .fetch_one(&mut *conn)
    .await?;
    Ok(AiCreatorJobId(row.id))
}

/// The user's job
pub async fn get_job(
    pool: &PgPool,
    user_id: UserId,
    id: AiCreatorJobId,
) -> sqlx::Result<Option<JobRow>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select id, jig_id, brief as "brief: Json<AssessReviewBrief>", source_ids, state
from ai_creator_job
where id = $1 and user_id = $2
"#,
        id.0,
        user_id.0,
    )
    .fetch_optional(pool)
    .await?;
    Ok(row.map(|row| JobRow {
        id: AiCreatorJobId(row.id),
        jig_id: JigId(row.jig_id),
        brief: row.brief.0,
        source_ids: row.source_ids,
        state: row.state,
    }))
}

/// Take the job's lease, if nobody holds it: the job and the lease's end (which identifies this
/// lease, see [`release_job`]). `None` when the job is missing or busy.
pub async fn claim_job(
    pool: &PgPool,
    user_id: UserId,
    id: AiCreatorJobId,
) -> sqlx::Result<Option<(JobRow, DateTime<Utc>)>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
update ai_creator_job
set running_until = now() + make_interval(secs => $3)
where id = $1 and user_id = $2 and (running_until is null or running_until < now())
returning id, jig_id, brief as "brief: Json<AssessReviewBrief>", source_ids, state,
          running_until as "running_until!"
"#,
        id.0,
        user_id.0,
        LEASE_SECONDS,
    )
    .fetch_optional(pool)
    .await?;
    Ok(row.map(|row| {
        let job = JobRow {
            id: AiCreatorJobId(row.id),
            jig_id: JigId(row.jig_id),
            brief: row.brief.0,
            source_ids: row.source_ids,
            state: row.state,
        };
        (job, row.running_until)
    }))
}

/// Save the job's state and release its lease.
pub async fn save_job(
    pool: &PgPool,
    id: AiCreatorJobId,
    state: &serde_json::Value,
) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"update ai_creator_job set state = $2, running_until = null where id = $1"#,
        id.0,
        state,
    )
    .execute(pool)
    .await?;
    Ok(())
}

/// Release the job's lease without saving (the request that held it was dropped), only if it
/// is still the lease that ended at `lease_until`: after it expired, another request may hold a
/// newer one.
pub async fn release_job(
    pool: &PgPool,
    id: AiCreatorJobId,
    lease_until: DateTime<Utc>,
) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"update ai_creator_job set running_until = null where id = $1 and running_until = $2"#,
        id.0,
        lease_until,
    )
    .execute(pool)
    .await?;
    Ok(())
}

/// Whether anyone has an unfinished job for this JIG
pub async fn is_building(pool: &PgPool, jig_id: JigId) -> sqlx::Result<bool> {
    sqlx::query_scalar!(
        //language=SQL
        r#"
select exists(
    select 1 from ai_creator_job
    where jig_id = $1 and coalesce((state->>'done')::boolean, false) = false
) as "exists!"
"#,
        jig_id.0,
    )
    .fetch_one(pool)
    .await
}

/// The user's newest unfinished job for this JIG
pub async fn unfinished_job(
    pool: &PgPool,
    user_id: UserId,
    jig_id: JigId,
) -> sqlx::Result<Option<AiCreatorJobId>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select id from ai_creator_job
where jig_id = $1 and user_id = $2 and coalesce((state->>'done')::boolean, false) = false
order by created_at desc
limit 1
"#,
        jig_id.0,
        user_id.0,
    )
    .fetch_optional(pool)
    .await?;
    Ok(row.map(|row| AiCreatorJobId(row.id)))
}
