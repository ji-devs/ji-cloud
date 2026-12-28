//! JIGs, for AI apps: only the drafts of the person's own JIGs.
//!
//! [`own_draft`] is the one place that decides what is theirs. It is stricter than
//! [`super::jig::authz`]: an admin's app reaches the admin's own JIGs only, and nobody's app
//! reaches a student's JIG.

use shared::domain::{
    agent::{AgentJigSummary, AGENT_JIGS_PER_PAGE},
    jig::JigId,
    module::{ModuleBody, ModuleId, ModuleKind, StableModuleId},
    user::UserId,
};
use sqlx::{PgConnection, PgPool};
use uuid::Uuid;

/// The draft of the user's own JIG, locked against other changes until the transaction ends.
pub async fn own_draft(
    txn: &mut PgConnection,
    user: UserId,
    jig: JigId,
) -> sqlx::Result<Option<Uuid>> {
    sqlx::query_scalar!(
        //language=SQL
        r#"
select draft_id from jig
where id = $1 and author_id = $2 and not gated
for no key update
"#,
        jig.0,
        user.0,
    )
    .fetch_optional(txn)
    .await
}

/// An activity of a draft.
pub struct DraftModule {
    pub id: ModuleId,
    pub stable_id: StableModuleId,
    pub kind: ModuleKind,
    /// `None` if it can't be read
    pub body: Option<ModuleBody>,
    pub is_complete: bool,
    /// A hash of the saved content
    pub version: String,
}

/// The activities of a draft, in their order.
pub async fn modules(txn: &mut PgConnection, draft: Uuid) -> sqlx::Result<Vec<DraftModule>> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
select id, stable_id, kind as "kind!: ModuleKind", contents, is_complete, md5(contents::text) as "version!"
from jig_data_module
where jig_data_id = $1
order by index
"#,
        draft,
    )
    .fetch_all(txn)
    .await?;
    Ok(rows
        .into_iter()
        .map(|row| DraftModule {
            id: ModuleId(row.id),
            stable_id: StableModuleId(row.stable_id),
            kind: row.kind,
            body: ModuleBody::transform_response_kind(row.contents, row.kind).ok(),
            is_complete: row.is_complete,
            version: row.version,
        })
        .collect())
}

/// One page of the user's own JIGs, last edited first, and how many there are.
pub async fn list(
    db: &PgPool,
    user: UserId,
    q: &str,
    page: u32,
) -> sqlx::Result<(Vec<AgentJigSummary>, u32)> {
    let total = sqlx::query_scalar!(
        //language=SQL
        r#"
select count(*) as "count!"
from jig join jig_data draft on draft.id = jig.draft_id
where author_id = $1 and not gated and strpos(lower(draft.display_name), lower($2)) > 0
"#,
        user.0,
        q,
    )
    .fetch_one(db)
    .await?;
    let rows = sqlx::query!(
        //language=SQL
        r#"
select jig.id, draft.display_name, jig.published_at is not null as "is_published!",
       coalesce(draft.updated_at, draft.created_at) as "last_edited!",
       (select count(*) from jig_data_module where jig_data_id = draft.id) as "module_count!"
from jig join jig_data draft on draft.id = jig.draft_id
where author_id = $1 and not gated and strpos(lower(draft.display_name), lower($2)) > 0
order by coalesce(draft.updated_at, draft.created_at) desc, jig.id
limit $3 offset $4
"#,
        user.0,
        q,
        i64::from(AGENT_JIGS_PER_PAGE),
        i64::from(page) * i64::from(AGENT_JIGS_PER_PAGE),
    )
    .fetch_all(db)
    .await?;
    let jigs = rows
        .into_iter()
        .map(|row| AgentJigSummary {
            id: JigId(row.id),
            display_name: row.display_name,
            module_count: row.module_count as u32,
            is_published: row.is_published,
            last_edited: row.last_edited,
        })
        .collect();
    Ok((jigs, total as u32))
}
