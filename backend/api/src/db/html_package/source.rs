//! Which source an activity has: what a Custom Activity was made from.
//!
//! A source is found through the JIG and the activity it belongs to, never by its own id, so that
//! only who can edit that JIG gets it.

use shared::domain::{
    html_package::{HtmlPackageId, HtmlPackageStatus},
    jig::JigId,
    module::{body::Body, ModuleId, ModuleKind, StableModuleId},
    user::{UserId, UserScope},
};
use sqlx::{PgConnection, PgExecutor, PgPool};
use uuid::Uuid;

/// Where a source belongs.
#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub struct Place {
    /// The JIG
    pub jig: JigId,
    /// The activity, by the id that its draft and its live version share
    pub activity: StableModuleId,
}

/// The Custom Activity of a draft.
#[derive(Copy, Clone, Debug)]
pub struct Activity {
    /// Where it is
    pub place: Place,
    /// Its package: the one that is being checked, or else the one that plays
    pub package: Option<HtmlPackageId>,
}

/// What an activity has.
#[derive(Copy, Clone, Debug, Default, PartialEq, Eq)]
pub struct Link {
    /// Its source
    pub source: Option<HtmlPackageId>,
    /// The package that the activity had when its source was uploaded
    pub package: Option<HtmlPackageId>,
    /// The upload that becomes the source when it passes its check
    pub upload: Option<HtmlPackageId>,
}

/// Whether the user can edit the JIG: its author, or an admin. Nobody for a student's JIG, or one
/// that isn't there. Unlike `db::jig::authz`, a JIG whose author is gone is only for admins.
pub async fn can_edit(db: impl PgExecutor<'_>, user: UserId, jig: JigId) -> sqlx::Result<bool> {
    sqlx::query_scalar!(
        //language=SQL
        r#"
select exists (
    select 1 from jig
    where id = $2 and not gated and (
        exists (select 1 from user_scope where user_id = $1 and scope = any($3)) or
        (author_id = $1 and exists (select 1 from user_scope where user_id = $1 and scope = $4))
    )
) as "can_edit!"
"#,
        user.0,
        jig.0,
        &[UserScope::Admin as i16, UserScope::AdminAsset as i16][..],
        UserScope::ManageSelfAsset as i16,
    )
    .fetch_one(db)
    .await
}

/// The activity, if the JIG's draft has it and it is a Custom Activity.
pub async fn find_activity(
    db: &PgPool,
    jig: JigId,
    module: ModuleId,
) -> sqlx::Result<Option<Activity>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select m.stable_id, m.contents
from jig j
join jig_data_module m on m.jig_data_id = j.draft_id
where j.id = $1 and m.id = $2 and m.kind = $3
"#,
        jig.0,
        module.0,
        ModuleKind::HtmlPackage as i16,
    )
    .fetch_optional(db)
    .await?;
    Ok(row.map(|row| {
        let body = Body::transform_response_kind(row.contents, ModuleKind::HtmlPackage).ok();
        let content = match body {
            Some(Body::HtmlPackage(data)) => data.content,
            _ => None,
        };
        Activity {
            place: Place {
                jig,
                activity: StableModuleId(row.stable_id),
            },
            package: content.and_then(|it| it.upload.or(it.package.map(|package| package.id))),
        }
    }))
}

/// The JIG that has the module in its draft.
pub async fn find_jig(db: &PgPool, module: ModuleId) -> sqlx::Result<Option<JigId>> {
    let id = sqlx::query_scalar!(
        //language=SQL
        r#"
select j.id from jig j
join jig_data_module m on m.jig_data_id = j.draft_id
where m.id = $1
"#,
        module.0,
    )
    .fetch_optional(db)
    .await?;
    Ok(id.map(JigId))
}

/// What the activity has.
pub async fn get(db: &PgPool, Place { jig, activity }: Place) -> sqlx::Result<Link> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select source_id, package_id, upload_id from html_package_source
where jig_id = $1 and stable_module_id = $2
"#,
        jig.0,
        activity.0,
    )
    .fetch_optional(db)
    .await?;
    Ok(row.map_or_else(Link::default, |row| Link {
        source: row.source_id.map(HtmlPackageId),
        package: row.package_id.map(HtmlPackageId),
        upload: row.upload_id.map(HtmlPackageId),
    }))
}

/// Remember an upload, in the place of any before it.
pub async fn set_upload(
    txn: &mut PgConnection,
    Activity { place, package }: Activity,
    upload: HtmlPackageId,
) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
insert into html_package_source (jig_id, stable_module_id, upload_id, upload_package_id)
values ($1, $2, $3, $4)
on conflict (jig_id, stable_module_id) do update
set upload_id = excluded.upload_id, upload_package_id = excluded.upload_package_id
"#,
        place.jig.0,
        place.activity.0,
        upload.0,
        package.map(|it| it.0),
    )
    .execute(txn)
    .await?;
    Ok(())
}

/// An upload passed its check: it is the source now, unless it was given up meanwhile.
pub(super) async fn attach(txn: &mut PgConnection, upload: HtmlPackageId) -> sqlx::Result<()> {
    let replaced = sqlx::query_scalar!(
        //language=SQL
        r#"
select source_id as "id!" from html_package_source
where upload_id = $1 and source_id is not null
for update
"#,
        upload.0,
    )
    .fetch_all(&mut *txn)
    .await?;
    release(&mut *txn, replaced).await?;
    sqlx::query!(
        //language=SQL
        r#"
update html_package_source
set source_id = upload_id, package_id = upload_package_id, upload_id = null, upload_package_id = null
where upload_id = $1
"#,
        upload.0,
    )
    .execute(txn)
    .await?;
    Ok(())
}

/// Start the day after which [`unused`] gives a source, for those that lose a place.
async fn release(txn: &mut PgConnection, sources: Vec<Uuid>) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"update html_package set updated_at = now() where id = any($1)"#,
        &sources,
    )
    .execute(txn)
    .await?;
    Ok(())
}

/// Take the source and any upload away, or only this upload.
pub async fn remove(
    db: &PgPool,
    Place { jig, activity }: Place,
    upload: Option<HtmlPackageId>,
) -> sqlx::Result<()> {
    let mut txn = db.begin().await?;
    if let Some(upload) = upload {
        sqlx::query!(
            //language=SQL
            r#"
update html_package_source set upload_id = null, upload_package_id = null
where jig_id = $1 and stable_module_id = $2 and upload_id = $3
"#,
            jig.0,
            activity.0,
            upload.0,
        )
        .execute(&mut *txn)
        .await?;
    } else {
        let sources = sqlx::query_scalar!(
            //language=SQL
            r#"
delete from html_package_source where jig_id = $1 and stable_module_id = $2
returning source_id
"#,
            jig.0,
            activity.0,
        )
        .fetch_all(&mut *txn)
        .await?;
        release(&mut txn, sources.into_iter().flatten().collect()).await?;
    }
    txn.commit().await
}

/// Give copies of activities the sources of the originals: pairs of the original's id and the
/// copy's. An upload that is still being checked stays with the original.
pub async fn copy(
    db: impl PgExecutor<'_>,
    from: JigId,
    to: JigId,
    activities: &[(StableModuleId, StableModuleId)],
) -> sqlx::Result<()> {
    let (originals, copies): (Vec<Uuid>, Vec<Uuid>) =
        activities.iter().map(|(from, to)| (from.0, to.0)).unzip();
    sqlx::query!(
        //language=SQL
        r#"
insert into html_package_source (jig_id, stable_module_id, source_id, package_id)
select $2, pair.copy, s.source_id, s.package_id
from unnest($3::uuid[], $4::uuid[]) as pair(original, copy)
join html_package_source s on s.jig_id = $1 and s.stable_module_id = pair.original
where s.source_id is not null
on conflict do nothing
"#,
        from.0,
        to.0,
        &originals,
        &copies,
    )
    .execute(db)
    .await?;
    Ok(())
}

/// Some sources that no activity has had for a day, whose files can go.
pub async fn unused(db: &PgPool) -> sqlx::Result<Vec<HtmlPackageId>> {
    // Activities that were deleted, from the draft and from what is live
    sqlx::query!(
        //language=SQL
        r#"
with gone as (
    delete from html_package_source s
    where not exists (
        select 1 from jig j
        join jig_data_module m on m.jig_data_id in (j.draft_id, j.live_id)
        where j.id = s.jig_id and m.stable_id = s.stable_module_id
    )
    returning source_id
)
update html_package set updated_at = now() where id in (select source_id from gone)
"#
    )
    .execute(db)
    .await?;
    let ids = sqlx::query_scalar!(
        //language=SQL
        r#"
select id from html_package p
where kind = $1 and status = any($2) and files <> '[]' and updated_at < now() - interval '1 day'
  and not exists (select 1 from html_package_source s where p.id in (s.source_id, s.upload_id))
limit 5
"#,
        super::PackageKind::Source as i16,
        &[
            HtmlPackageStatus::Approved as i16,
            HtmlPackageStatus::Disabled as i16
        ][..],
    )
    .fetch_all(db)
    .await?;
    Ok(ids.into_iter().map(HtmlPackageId).collect())
}
