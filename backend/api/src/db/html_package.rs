//! Custom Activities: uploaded packages, their checks and the Safety Prompt.

pub mod source;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use shared::domain::{
    html_package::{
        AdminHtmlPackage, HtmlPackageFile, HtmlPackageId, HtmlPackageLimits,
        HtmlPackageLimitsResponse, HtmlPackagePromptVersion, HtmlPackageStatus,
    },
    user::UserId,
};
use sqlx::{types::Json, PgConnection, PgPool};

/// How long one check may hold a package. Longer than a check may take.
const LEASE_SECONDS: f64 = 330.0;
/// A package that waits longer than this for its check isn't going to get one
const STALE_SECONDS: f64 = 1800.0;
/// What a check counts for until it ends, in millionths of a dollar. Most cost a few cents.
const CHECK_ESTIMATE: i64 = 100_000;
/// Packages on one admin page
const PAGE_SIZE: i64 = 25;
/// Saved prompts that the admin page lists
const PROMPT_HISTORY: i64 = 50;

/// What a package is for.
#[derive(sqlx::Type, Copy, Clone, Debug, PartialEq, Eq)]
#[repr(i16)]
pub enum PackageKind {
    /// It plays, once it passed its check
    Activity = 0,
    /// What an activity was made from. It never plays.
    Source = 1,
}

/// What a check concluded.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq, Eq)]
#[serde(default)]
pub struct Report {
    /// Why it was rejected, for the person who uploaded it
    pub reasons: Vec<String>,
    /// What the activity is
    pub summary: String,
    /// What was noticed on the way, for admins
    pub findings: Vec<String>,
}

/// A package.
#[derive(Clone, Debug)]
pub struct Package {
    /// Its id
    pub id: HtmlPackageId,
    /// What it is for
    pub kind: PackageKind,
    /// Who uploaded it
    pub author_id: Option<UserId>,
    /// The folder's name
    pub name: String,
    /// Its files
    pub files: Vec<HtmlPackageFile>,
    /// How many checks of it were ever started
    pub checks: i32,
    /// Where it is in its life
    pub status: HtmlPackageStatus,
    /// The last check's conclusion
    pub report: Report,
    /// When it was uploaded
    pub created_at: DateTime<Utc>,
}

/// Save a new package, whose files are still to come.
pub async fn create(
    db: &mut PgConnection,
    kind: PackageKind,
    author: UserId,
    name: &str,
    files: &[HtmlPackageFile],
) -> sqlx::Result<HtmlPackageId> {
    let total: u64 = files.iter().map(|file| file.size).sum();
    let id = sqlx::query_scalar!(
        //language=SQL
        r#"
insert into html_package (author_id, name, files, total_bytes, kind)
values ($1, $2, $3, $4, $5)
returning id
"#,
        author.0,
        name,
        Json(files) as _,
        total as i64,
        kind as i16,
    )
    .fetch_one(db)
    .await?;
    Ok(HtmlPackageId(id))
}

/// Save the files that came out of the package's zip.
pub async fn set_files(
    db: &PgPool,
    id: HtmlPackageId,
    files: &[HtmlPackageFile],
) -> sqlx::Result<()> {
    let total: u64 = files.iter().map(|file| file.size).sum();
    sqlx::query!(
        //language=SQL
        r#"update html_package set files = $2, total_bytes = $3 where id = $1"#,
        id.0,
        Json(files) as _,
        total as i64,
    )
    .execute(db)
    .await?;
    Ok(())
}

/// What the packages of the last day add up to.
pub struct Usage {
    /// How many of this kind the user uploaded
    pub uploads: i64,
    /// What the checks of the user's cost, in millionths of a dollar
    pub cost: i64,
    /// What the checks of everybody's cost
    pub total_cost: i64,
}

/// What was uploaded and spent in the last day. A check that is waiting or running counts as
/// [`CHECK_ESTIMATE`], because its cost is only known once it ends. The cost of a package counts
/// from its last change: it can be checked long after it was uploaded. So an old cost can count
/// again when its package changes, but none is ever missed.
pub async fn usage_today(db: &PgPool, author: UserId, kind: PackageKind) -> sqlx::Result<Usage> {
    sqlx::query_as!(
        Usage,
        //language=SQL
        r#"
select count(*) filter (where author_id = $1 and kind = $2 and created_at > now() - interval '1 day') as "uploads!",
       coalesce(sum(cost) filter (where author_id = $1), 0)::bigint as "cost!",
       coalesce(sum(cost), 0)::bigint as "total_cost!"
from (
    select author_id, kind, created_at,
           cost_micro_usd + case when status = $3 then $4::bigint else 0 end as cost
    from html_package
    where updated_at > now() - interval '1 day'
) today
"#,
        author.0,
        kind as i16,
        HtmlPackageStatus::Checking as i16,
        CHECK_ESTIMATE,
    )
    .fetch_one(db)
    .await
}

/// What admins set as the limits of a day.
pub async fn limits(db: &PgPool) -> sqlx::Result<HtmlPackageLimits> {
    let row = sqlx::query!(
        //language=SQL
        r#"select max_uploads, max_user_dollars, max_total_dollars from html_package_limits where singleton"#
    )
    .fetch_one(db)
    .await?;
    // The table has no numbers below 0
    Ok(HtmlPackageLimits {
        max_uploads: row.max_uploads.map(i32::unsigned_abs),
        max_user_dollars: row.max_user_dollars.unsigned_abs(),
        max_total_dollars: row.max_total_dollars.unsigned_abs(),
    })
}

/// The limits, with what was spent in the last day.
pub async fn limits_and_use(db: &PgPool) -> sqlx::Result<HtmlPackageLimitsResponse> {
    let recent_cost_micro_usd = sqlx::query_scalar!(
        //language=SQL
        r#"
select coalesce(sum(cost_micro_usd), 0)::bigint as "cost!"
from html_package
where updated_at > now() - interval '1 day'
"#
    )
    .fetch_one(db)
    .await?;
    Ok(HtmlPackageLimitsResponse {
        limits: limits(db).await?,
        recent_cost_micro_usd,
    })
}

/// Set the limits of a day, for every upload from now on.
pub async fn save_limits(db: &PgPool, limits: &HtmlPackageLimits) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
update html_package_limits
set max_uploads = $1, max_user_dollars = $2, max_total_dollars = $3, updated_at = now()
where singleton
"#,
        limits.max_uploads.map(u32::cast_signed),
        limits.max_user_dollars.cast_signed(),
        limits.max_total_dollars.cast_signed(),
    )
    .execute(db)
    .await?;
    Ok(())
}

/// The package. One whose check never came is failed first, so that it can be tried again.
pub async fn get(db: &PgPool, id: HtmlPackageId) -> sqlx::Result<Option<Package>> {
    sqlx::query!(
        //language=SQL
        r#"
update html_package set status = $2, running_until = null
where id = $1 and status = $3 and updated_at < now() - make_interval(secs => $4)
"#,
        id.0,
        HtmlPackageStatus::Failed as i16,
        HtmlPackageStatus::Checking as i16,
        STALE_SECONDS,
    )
    .execute(db)
    .await?;
    let row = sqlx::query!(
        //language=SQL
        r#"
select id, kind as "kind: PackageKind", author_id, name, created_at,
       files as "files: Json<Vec<HtmlPackageFile>>", checks, status as "status: HtmlPackageStatus", report as "report: Json<Report>"
from html_package
where id = $1
"#,
        id.0,
    )
    .fetch_optional(db)
    .await?;
    Ok(row.map(|row| Package {
        id: HtmlPackageId(row.id),
        kind: row.kind,
        author_id: row.author_id.map(UserId),
        name: row.name,
        files: row.files.0,
        checks: row.checks,
        status: row.status,
        report: row.report.0,
        created_at: row.created_at,
    }))
}

/// Move the package from one of these statuses to another, with all its tries ahead of it;
/// `false` if it had none of them.
pub async fn change_status(
    db: &PgPool,
    id: HtmlPackageId,
    from: &[HtmlPackageStatus],
    to: HtmlPackageStatus,
) -> sqlx::Result<bool> {
    let from: Vec<i16> = from.iter().map(|status| *status as i16).collect();
    let done = sqlx::query!(
        //language=SQL
        r#"update html_package set status = $3, tries = 0 where id = $1 and status = any($2)"#,
        id.0,
        &from,
        to as i16,
    )
    .execute(db)
    .await?;
    Ok(done.rows_affected() == 1)
}

/// Whether a check may start.
#[derive(Debug, PartialEq, Eq)]
pub enum Claim {
    /// This one holds the package
    Taken {
        /// Until when, which is also the name of the lease
        lease: DateTime<Utc>,
        /// How often a check was started, this one included
        tries: i32,
    },
    /// Another check is running
    Busy,
    /// There is nothing to check
    NothingToDo,
}

/// Take the package for a check, unless another check has it.
pub async fn claim(db: &PgPool, id: HtmlPackageId, kind: PackageKind) -> sqlx::Result<Claim> {
    let taken = sqlx::query!(
        //language=SQL
        r#"
update html_package
set running_until = now() + make_interval(secs => $3), tries = tries + 1,
    checks = checks + 1
where id = $1 and status = $2 and kind = $4 and (running_until is null or running_until < now())
returning running_until as "running_until!", tries
"#,
        id.0,
        HtmlPackageStatus::Checking as i16,
        LEASE_SECONDS,
        kind as i16,
    )
    .fetch_optional(db)
    .await?;
    if let Some(row) = taken {
        return Ok(Claim::Taken {
            lease: row.running_until,
            tries: row.tries,
        });
    }
    let is_waiting = sqlx::query_scalar!(
        //language=SQL
        r#"select exists(select 1 from html_package where id = $1 and status = $2 and kind = $3) as "exists!""#,
        id.0,
        HtmlPackageStatus::Checking as i16,
        kind as i16,
    )
    .fetch_one(db)
    .await?;
    Ok(if is_waiting {
        Claim::Busy
    } else {
        Claim::NothingToDo
    })
}

/// Add what a check cost, whatever became of it.
pub async fn add_cost(db: &PgPool, id: HtmlPackageId, cost: i64) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"update html_package set cost_micro_usd = cost_micro_usd + $2 where id = $1"#,
        id.0,
        cost,
    )
    .execute(db)
    .await?;
    Ok(())
}

/// End the check that holds `lease`; `false` if the package is no longer its own.
/// A source that passed takes its place at the activity with it.
/// `report: None` keeps the last one, and `status: Checking` leaves the package for another try.
pub async fn finish(
    db: &PgPool,
    id: HtmlPackageId,
    lease: DateTime<Utc>,
    status: HtmlPackageStatus,
    report: Option<&Report>,
    prompt_id: Option<i32>,
) -> sqlx::Result<bool> {
    let mut txn = db.begin().await?;
    let done = sqlx::query!(
        //language=SQL
        r#"
update html_package
set status = $3, report = coalesce($4, report), prompt_id = $5, running_until = null
where id = $1 and running_until = $2 and status = $6
"#,
        id.0,
        lease,
        status as i16,
        report.map(Json) as _,
        prompt_id,
        HtmlPackageStatus::Checking as i16,
    )
    .execute(&mut *txn)
    .await?;
    let is_done = done.rows_affected() == 1;
    if is_done && status == HtmlPackageStatus::Approved {
        source::attach(&mut txn, id).await?;
    }
    txn.commit().await?;
    Ok(is_done)
}

/// One page of packages for the admin page, newest first, and how many pages there are.
pub async fn list(
    db: &PgPool,
    status: Option<HtmlPackageStatus>,
    page: u32,
) -> sqlx::Result<(Vec<AdminHtmlPackage>, u32)> {
    let status = status.map(|status| status as i16);
    let total = sqlx::query_scalar!(
        //language=SQL
        r#"select count(*) as "count!" from html_package where $1::smallint is null or status = $1"#,
        status,
    )
    .fetch_one(db)
    .await?;
    let rows = sqlx::query!(
        //language=SQL
        r#"
select p.id, p.name, p.kind = 1 as "is_source!", p.status as "status: HtmlPackageStatus", p.report as "report: Json<Report>",
       jsonb_array_length(p.files) as "file_count!", p.total_bytes, p.cost_micro_usd, p.created_at,
       nullif(trim(concat(u.given_name, ' ', u.family_name)), '') as author_name
from html_package p
left join user_profile u on u.user_id = p.author_id
where $1::smallint is null or p.status = $1
order by p.created_at desc, p.id
limit $2 offset $3
"#,
        status,
        PAGE_SIZE,
        i64::from(page) * PAGE_SIZE,
    )
    .fetch_all(db)
    .await?;
    let packages = rows
        .into_iter()
        .map(|row| {
            let Report {
                reasons,
                summary,
                findings,
            } = row.report.0;
            AdminHtmlPackage {
                id: HtmlPackageId(row.id),
                name: row.name,
                is_source: row.is_source,
                status: row.status,
                reasons,
                summary,
                findings,
                file_count: row.file_count as u32,
                total_bytes: row.total_bytes as u64,
                cost_micro_usd: row.cost_micro_usd,
                author_name: row.author_name,
                created_at: row.created_at,
            }
        })
        .collect();
    let pages = (total + PAGE_SIZE - 1) / PAGE_SIZE;
    Ok((packages, pages as u32))
}

/// The Safety Prompt in use and its id; `None` while the default one is.
pub async fn current_prompt(db: &PgPool) -> sqlx::Result<Option<(i32, String)>> {
    let row = sqlx::query!(
        //language=SQL
        r#"select id, text from html_package_prompt order by id desc limit 1"#
    )
    .fetch_optional(db)
    .await?;
    Ok(row.map(|row| (row.id, row.text)))
}

/// The saved Safety Prompts, newest first.
pub async fn prompts(db: &PgPool) -> sqlx::Result<Vec<HtmlPackagePromptVersion>> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
select p.text, p.created_at,
       nullif(trim(concat(u.given_name, ' ', u.family_name)), '') as author_name
from html_package_prompt p
left join user_profile u on u.user_id = p.author_id
order by p.id desc
limit $1
"#,
        PROMPT_HISTORY,
    )
    .fetch_all(db)
    .await?;
    Ok(rows
        .into_iter()
        .map(|row| HtmlPackagePromptVersion {
            text: row.text,
            created_at: row.created_at,
            author_name: row.author_name,
        })
        .collect())
}

/// Save a Safety Prompt, which every check uses from now on.
pub async fn save_prompt(db: &PgPool, text: &str, author: UserId) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"insert into html_package_prompt (text, author_id) values ($1, $2)"#,
        text,
        author.0,
    )
    .execute(db)
    .await?;
    Ok(())
}
