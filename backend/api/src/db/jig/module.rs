use anyhow::Context;
use shared::domain::{
    asset::DraftOrLive,
    jig::{
        assess_review::{bodies, is_activity_kind, QuestionBank, ACTIVITY_KINDS},
        JigId,
    },
    module::{body::ThemeId, LiteModule, Module, ModuleBody, ModuleId, ModuleKind, StableModuleId},
};
use sqlx::{PgConnection, PgPool};
use std::cmp;
use uuid::Uuid;

use super::{
    access::{access, Access, JigPass},
    assess_review,
};

/// In an Assess & Review JIG, the body to store for an activity save (see
/// `bodies::guard_update`); `None` to store the request's body as is.
async fn guard_assess_review(
    txn: &mut PgConnection,
    draft_id: Uuid,
    id: ModuleId,
    body: &ModuleBody,
) -> anyhow::Result<Option<ModuleBody>> {
    if !is_activity_kind(body.kind()) {
        return Ok(None);
    }
    let Some(bank) = assess_review::draft_bank_if_assess_review(txn, draft_id).await? else {
        return Ok(None);
    };
    let stored = stored_body(txn, draft_id, id).await?;
    Ok(Some(bodies::guard_update(stored, body.clone(), &bank)))
}

/// The stored body of a draft module, if it can be read
async fn stored_body(
    txn: &mut PgConnection,
    draft_id: Uuid,
    id: ModuleId,
) -> anyhow::Result<Option<ModuleBody>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select kind as "kind!: ModuleKind", contents
from jig_data_module
where jig_data_id = $1 and id = $2
for update
"#,
        draft_id,
        id.0,
    )
    .fetch_optional(&mut *txn)
    .await?;
    Ok(row.and_then(|row| ModuleBody::transform_response_kind(row.contents, row.kind).ok()))
}

pub async fn create(
    pool: &PgPool,
    parent: JigId,
    body: ModuleBody,
    is_complete: bool,
) -> anyhow::Result<LiteModule> {
    let mut txn = pool.begin().await?;
    let module = create_in(&mut txn, parent, body, is_complete).await?;
    txn.commit().await?;
    Ok(module)
}

/// [`create`], as a part of something larger.
pub async fn create_in(
    txn: &mut PgConnection,
    parent: JigId,
    body: ModuleBody,
    is_complete: bool,
) -> anyhow::Result<LiteModule> {
    let draft_id = sqlx::query!(
        //language=SQL
        r#"
select draft_id from jig where jig.id = $1 for no key update
"#,
        parent.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .map(|it| it.draft_id);

    // Assess & Review JIGs: a new activity, from the module picker or a copy, is filled from the bank.
    let (body, is_complete) = match draft_id {
        Some(draft_id) if is_activity_kind(body.kind()) => {
            match assess_review::draft_bank_if_assess_review(txn, draft_id).await? {
                Some(bank) => {
                    let derived = derived_new_activity(txn, draft_id, &bank, body.kind()).await?;
                    // A copied activity keeps its settings; its questions are the bank's.
                    let body = bodies::guard_update(Some(derived), body, &bank);
                    let is_complete = body.is_complete();
                    (body, is_complete)
                }
                None => (body, is_complete),
            }
        }
        _ => (body, is_complete),
    };

    insert(txn, draft_id, &body, is_complete).await
}

/// Append a module to a `jig_data` row, as is.
pub async fn insert(
    txn: &mut PgConnection,
    jig_data_id: Option<Uuid>,
    body: &ModuleBody,
    is_complete: bool,
) -> anyhow::Result<LiteModule> {
    let (kind, body) = ModuleBody::map_module_contents(body)?;

    sqlx::query!(
        //language=SQL
        r#"
insert into jig_data_module (jig_data_id, kind, contents, index, is_complete)
values ($1, $2, $3, (select count(*) from jig_data_module where jig_data_id = $1), $4)
returning id, stable_id, "index"
"#,
        jig_data_id,
        kind as i16,
        body,
        is_complete,
    )
    .fetch_one(&mut *txn)
    .await
    .map(|it| LiteModule {
        id: ModuleId(it.id),
        stable_id: StableModuleId(it.stable_id),
        kind,
        is_complete,
    })
    .map_err(Into::into)
}

/// A new activity body for an Assess & Review JIG, from its bank.
async fn derived_new_activity(
    txn: &mut PgConnection,
    draft_id: Uuid,
    bank: &QuestionBank,
    kind: ModuleKind,
) -> anyhow::Result<ModuleBody> {
    let jig = sqlx::query!(
        //language=SQL
        r#"
select theme as "theme!: ThemeId",
       (select count(*) from jig_data_module
        where jig_data_id = $1 and kind = any($2)) as "activities!"
from jig_data where id = $1
"#,
        draft_id,
        &ACTIVITY_KINDS.iter().map(|k| *k as i16).collect::<Vec<_>>(),
    )
    .fetch_one(&mut *txn)
    .await?;
    let fitting = bank.fitting_count(kind);
    let per_play = bodies::build_per_play(
        kind,
        bank.questions.len(),
        jig.activities as usize + 1,
        fitting,
    );
    let mode = bodies::word_puzzles_mode_for(bank.brief.age_band.as_deref());
    bodies::new_activity_body(kind, bank, jig.theme, per_play, mode)
        .context("not an Assess & Review activity")
}

pub async fn get_live(
    pool: &PgPool,
    id: ModuleId,
    pass: Option<&JigPass>,
) -> anyhow::Result<Option<Module>> {
    let module = sqlx::query!(
        //language=SQL
        r#"
select jig.id      as "jig_id!: JigId",
       jdm.id          as "id!: ModuleId",
       stable_id   as "stable_id!: StableModuleId",
       contents    as "body!",
       created_at  as "created_at!",
       updated_at  as "updated_at!",
       kind        as "kind!: ModuleKind",
       is_complete as "is_complete!"
from jig_data_module "jdm"
inner join jig on jig.live_id = jdm.jig_data_id 
where jdm.id is not distinct from $1 
"#,
        id.0,
    )
    .fetch_optional(pool)
    .await?;

    if let Some(module) = &module {
        if access(pool, module.jig_id, DraftOrLive::Live, pass).await? == Access::Refused {
            return Ok(None);
        }
    }

    let map_response = |body, kind| ModuleBody::transform_response_kind(body, kind);

    match module {
        Some(it) => Ok(Some(Module {
            id: it.id,
            stable_id: it.stable_id,
            created_at: it.created_at,
            updated_at: it.updated_at,
            body: map_response(it.body, it.kind).context(anyhow::anyhow!(
                "failed to transform module of kind {:?}",
                it.kind
            ))?,
            is_complete: it.is_complete,
            is_updated: it.created_at < it.updated_at,
        })),
        None => Ok(None),
    }
}

pub async fn get_draft(
    pool: &PgPool,
    id: ModuleId,
    pass: Option<&JigPass>,
) -> anyhow::Result<Option<Module>> {
    let module = sqlx::query!(
        //language=SQL
        r#"
select jig.id      as "jig_id!: JigId",
       jdm.id      as "id!: ModuleId",
       stable_id   as "stable_id!: StableModuleId",
       contents    as "body!",
       created_at  as "created_at!",
       updated_at  as "updated_at!",
       kind        as "kind!: ModuleKind",
       is_complete as "is_complete!"
from jig_data_module "jdm"
inner join jig on jig.draft_id = jdm.jig_data_id 
where jdm.id is not distinct from $1 
"#,
        id.0,
    )
    .fetch_optional(pool)
    .await?;

    if let Some(module) = &module {
        if access(pool, module.jig_id, DraftOrLive::Draft, pass).await? == Access::Refused {
            return Ok(None);
        }
    }

    let map_response = |body, kind| ModuleBody::transform_response_kind(body, kind);

    match module {
        Some(it) => Ok(Some(Module {
            id: it.id,
            stable_id: it.stable_id,
            created_at: it.created_at,
            updated_at: it.updated_at,
            body: map_response(it.body, it.kind).context(anyhow::anyhow!(
                "failed to transform module of kind {:?}",
                it.kind
            ))?,
            is_complete: it.is_complete,
            is_updated: it.created_at < it.updated_at,
        })),
        None => Ok(None),
    }
}

pub async fn update(
    pool: &PgPool,
    parent_id: JigId,
    id: ModuleId,
    body: Option<&ModuleBody>,
    new_index: Option<u16>,
    is_complete: Option<bool>,
) -> anyhow::Result<bool> {
    let mut txn = pool.begin().await?;
    let exists = update_in(&mut txn, parent_id, id, body, new_index, is_complete).await?;
    txn.commit().await?;
    Ok(exists)
}

/// [`update`], as a part of something larger.
pub async fn update_in(
    txn: &mut PgConnection,
    parent_id: JigId,
    id: ModuleId,
    body: Option<&ModuleBody>,
    new_index: Option<u16>,
    is_complete: Option<bool>,
) -> anyhow::Result<bool> {
    let draft_id = sqlx::query!(
        //language=SQL
        r#"
select draft_id from jig where jig.id = $1 for no key update
"#,
        parent_id.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .map(|it| it.draft_id);

    // Assess & Review JIGs: the questions come from the bank, never from the editor.
    let guarded = match (draft_id, body) {
        (Some(draft_id), Some(body)) => guard_assess_review(txn, draft_id, id, body).await?,
        _ => None,
    };
    let is_complete = guarded
        .as_ref()
        .map_or(is_complete, |b| Some(b.is_complete()));
    let body = guarded.as_ref().or(body);

    let (kind, body) = match body.map(ModuleBody::map_module_contents).transpose()? {
        Some((kind, body)) => (Some(kind), Some(body)),
        None => (None, None),
    };

    let index = sqlx::query!(
        //language=SQL
        r#"
select index from jig_data_module
where jig_data_id = $1 and jig_data_module.id is not distinct from $2
"#,
        draft_id,
        id.0,
    )
    .fetch_optional(&mut *txn)
    .await?;

    let index = match index {
        Some(it) => it.index,
        None => return Ok(false),
    };

    sqlx::query!(
        //language=SQL
        r#"
update jig_data_module
set contents    = coalesce($3, contents),
    kind        = coalesce($4, kind),
    is_complete = coalesce($5, is_complete)
where jig_data_id = $1
  and index = $2
"#,
        draft_id,
        index,
        body.as_ref(),
        kind.map(|it| it as i16),
        is_complete,
    )
    .execute(&mut *txn)
    .await?;

    if let Some(new_index) = new_index {
        let new_index = new_index as i16;

        let max_index = sqlx::query!(
            //language=SQL
            r#"select count(*) - 1 as "max_index!" from jig_data_module where jig_data_id = $1"#,
            draft_id
        )
        .fetch_one(&mut *txn)
        .await?
        .max_index;

        let new_index = cmp::min(new_index, max_index as i16);

        if new_index < index {
            sqlx::query!(
                //language=SQL
                r#"
update jig_data_module
set
    index = case when index = $2 then $3 else index + 1 end,
    updated_at = now()
where jig_data_id = $1 and index between $3 and $2
"#,
                draft_id,
                index,
                new_index
            )
            .execute(&mut *txn)
            .await?;
        } else if new_index > index {
            sqlx::query!(
                //language=SQL
                r#"
update jig_data_module
set
    index = case when index = $2 then $3 else index - 1 end,
    updated_at = now()
where jig_data_id = $1 and index between $2 and $3
"#,
                draft_id,
                index,
                new_index
            )
            .execute(&mut *txn)
            .await?;
        }
    }

    Ok(true)
}

pub async fn delete(pool: &PgPool, parent: JigId, id: ModuleId) -> anyhow::Result<()> {
    let mut txn = pool.begin().await?;
    delete_in(&mut txn, parent, id).await?;
    txn.commit().await?;
    Ok(())
}

/// [`delete`], as a part of something larger.
pub async fn delete_in(txn: &mut PgConnection, parent: JigId, id: ModuleId) -> anyhow::Result<()> {
    let draft_id = sqlx::query!(
        //language=SQL
        r#"
select draft_id from jig where jig.id = $1 for no key update
"#,
        parent.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .map(|it| it.draft_id);

    let idx = sqlx::query!(
        //language=SQL
        r#"
delete
from jig_data_module
where jig_data_id = $1 and jig_data_module.id is not distinct from $2
returning index
"#,
        draft_id,
        id.0,
    )
    .fetch_optional(&mut *txn)
    .await?
    .map(|it| it.index);

    if let Some(idx) = idx {
        sqlx::query!(
            //language=SQL
            r#"
update jig_data_module
set index = index - 1
where jig_data_id = $1
  and index > $2
"#,
            draft_id,
            idx,
        )
        .execute(&mut *txn)
        .await?;
    }

    Ok(())
}
