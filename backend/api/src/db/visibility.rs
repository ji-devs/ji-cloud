//! What admins hide from everybody else: see [`shared::domain::visibility`].

use shared::{
    config::RemoteTarget,
    domain::{
        module::{ModuleId, ModuleKind},
        user::{UserId, UserScope},
        visibility::{AdminVisibilityItem, HiddenItems, SiteFeature, VisibilityItem},
    },
};
use sqlx::PgPool;
use std::collections::HashMap;

/// The name of an item in the table. Never change one: it would forget what admins chose.
fn key(item: VisibilityItem) -> String {
    match item {
        VisibilityItem::Module(kind) => format!("module/{}", kind.as_str()),
        VisibilityItem::Feature(feature) => format!(
            "feature/{}",
            match feature {
                SiteFeature::AiCreator => "ai-creator",
                SiteFeature::AiImages => "ai-images",
                SiteFeature::AiWordSuggestions => "ai-word-suggestions",
                SiteFeature::AiApps => "ai-apps",
                SiteFeature::ClassMate => "classmate",
                SiteFeature::KidsCreate => "kids-create",
            }
        ),
    }
}

/// Everything that can be hidden, and whether people who aren't admins see it.
pub async fn all(db: &PgPool, target: RemoteTarget) -> sqlx::Result<Vec<AdminVisibilityItem>> {
    let chosen: HashMap<String, bool> =
        sqlx::query!("select item, is_visible from site_visibility")
            .fetch_all(db)
            .await?
            .into_iter()
            .map(|row| (row.item, row.is_visible))
            .collect();
    let items = VisibilityItem::all().map(|item| AdminVisibilityItem {
        item,
        is_visible: chosen
            .get(&key(item))
            .copied()
            .unwrap_or_else(|| item.is_visible_by_default(target)),
    });
    Ok(items.collect())
}

/// Show or hide something, for everybody who isn't an admin.
pub async fn set(db: &PgPool, item: VisibilityItem, is_visible: bool) -> sqlx::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
insert into site_visibility (item, is_visible) values ($1, $2)
on conflict (item) do update set is_visible = excluded.is_visible, updated_at = now()
"#,
        key(item),
        is_visible,
    )
    .execute(db)
    .await?;
    Ok(())
}

/// What this person doesn't have; `None` is somebody who isn't signed in.
pub async fn hidden_from(
    db: &PgPool,
    target: RemoteTarget,
    user: Option<UserId>,
) -> sqlx::Result<HiddenItems> {
    let is_admin = match user {
        Some(user) => super::user::has_scopes(db, user, &[UserScope::Admin]).await?,
        None => false,
    };
    let mut hidden = HiddenItems::default();
    for it in all(db, target).await? {
        if it.is_visible || is_admin {
            continue;
        }
        match it.item {
            VisibilityItem::Module(kind) => hidden.modules.push(kind),
            VisibilityItem::Feature(feature) => hidden.features.push(feature),
        }
    }
    Ok(hidden)
}

/// Whether this person may add an activity of this kind.
pub async fn has_module(
    db: &PgPool,
    target: RemoteTarget,
    user: UserId,
    kind: ModuleKind,
) -> sqlx::Result<bool> {
    let hidden = hidden_from(db, target, Some(user)).await?;
    Ok(!hidden.modules.contains(&kind))
}

/// Whether this person may make what an activity of this kind plays: also while it's hidden, if one
/// of their JIGs has such an activity, because that can still be changed.
pub async fn can_make(
    db: &PgPool,
    target: RemoteTarget,
    user: UserId,
    kind: ModuleKind,
) -> sqlx::Result<bool> {
    if has_module(db, target, user, kind).await? {
        return Ok(true);
    }
    sqlx::query_scalar!(
        //language=SQL
        r#"
select exists(
    select from jig
    inner join jig_data_module on jig_data_id = jig.draft_id
    where author_id = $1 and kind = $2
) as "has_one!"
"#,
        user.0,
        kind as i16,
    )
    .fetch_one(db)
    .await
}

/// Whether the module exists, in any asset, and is of another kind.
pub async fn is_other_kind(db: &PgPool, id: ModuleId, kind: ModuleKind) -> sqlx::Result<bool> {
    sqlx::query_scalar!(
        //language=SQL
        r#"
select exists(
    select from jig_data_module where id = $1 and kind <> $2
    union all
    select from playlist_data_module where id = $1 and kind <> $2
    union all
    select from resource_data_module where id = $1 and kind <> $2
    union all
    select from course_data_module where id = $1 and kind <> $2
) as "is_other!"
"#,
        id.0,
        kind as i16,
    )
    .fetch_one(db)
    .await
}

/// Whether this person may use a feature.
pub async fn has_feature(
    db: &PgPool,
    target: RemoteTarget,
    user: UserId,
    feature: SiteFeature,
) -> sqlx::Result<bool> {
    let hidden = hidden_from(db, target, Some(user)).await?;
    Ok(!hidden.features.contains(&feature))
}
