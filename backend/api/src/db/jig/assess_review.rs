//! Assess & Review JIGs: the question bank and the module bodies derived from it.
//!
//! The bank lives in `jig_question_bank`, one per `jig_data` row (draft and live). The activity
//! modules of the draft hold a copy of it, rewritten here whenever the bank is saved.

use anyhow::Context;
use shared::domain::{
    ai_creator::AiCreatorJobId,
    asset::DraftOrLive,
    jig::{
        assess_review::{
            bodies, compute_fits, AssessReviewBrief, AssessReviewSettings, DealActivity, Question,
            QuestionBank, QuestionInput,
        },
        JigId,
    },
    module::{body::ThemeId, ModuleBody, ModuleId, ModuleKind, StableModuleId},
    user::UserId,
};
use sqlx::{types::Json, PgConnection, PgPool};
use uuid::Uuid;

/// The Assess & Review data of one `jig_data` row.
pub struct BankRow {
    /// The `jig_data` row
    pub jig_data_id: Uuid,
    /// The JIG's settings; `None` for an ordinary JIG
    pub settings: Option<AssessReviewSettings>,
    /// The bank, if one was saved
    pub bank: Option<QuestionBank>,
}

/// The JIG's draft or live `jig_data` row with its settings and bank.
pub async fn get(
    conn: &mut PgConnection,
    jig_id: JigId,
    draft_or_live: DraftOrLive,
) -> anyhow::Result<Option<BankRow>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select jig_data.id                       as "jig_data_id!",
       jig_data.assess_review            as "settings: Json<AssessReviewSettings>",
       jig_question_bank.bank            as "bank?: Json<QuestionBank>"
from jig
inner join jig_data on jig_data.id = case when $2 = 0 then jig.draft_id else jig.live_id end
left join jig_question_bank on jig_question_bank.jig_data_id = jig_data.id
where jig.id = $1
"#,
        jig_id.0,
        draft_or_live as i16,
    )
    .fetch_optional(&mut *conn)
    .await?;

    Ok(row.map(|row| BankRow {
        jig_data_id: row.jig_data_id,
        settings: row.settings.map(|it| it.0),
        bank: row.bank.map(|it| it.0),
    }))
}

/// The activity modules of a `jig_data` row, in module order, with how many questions each
/// plays.
pub async fn activities(
    conn: &mut PgConnection,
    jig_data_id: Uuid,
) -> anyhow::Result<Vec<DealActivity>> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
select stable_id as "stable_id!: StableModuleId", kind as "kind!: ModuleKind", contents
from jig_data_module
where jig_data_id = $1
order by "index"
"#,
        jig_data_id,
    )
    .fetch_all(&mut *conn)
    .await?;

    let mut activities = Vec::new();
    for row in rows {
        if !shared::domain::jig::assess_review::is_activity_kind(row.kind) {
            continue;
        }
        let contents = row.contents;
        let body = match ModuleBody::transform_response_kind(contents, row.kind) {
            Ok(body) => body,
            Err(e) => {
                log::warn!("skipping unreadable module {:?}: {e}", row.stable_id);
                continue;
            }
        };
        if let Some(count) = bodies::clamped_questions_per_play(&body) {
            activities.push(DealActivity {
                stable_module_id: row.stable_id,
                kind: row.kind,
                questions_per_play: count,
            });
        }
    }
    Ok(activities)
}

/// Save a bank on a `jig_data` row (insert or replace).
pub async fn write_bank(
    conn: &mut PgConnection,
    jig_data_id: Uuid,
    bank: &QuestionBank,
) -> anyhow::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"
insert into jig_question_bank (jig_data_id, bank)
values ($1, $2)
on conflict (jig_data_id) do update set bank = excluded.bank
"#,
        jig_data_id,
        serde_json::to_value(bank)?,
    )
    .execute(&mut *conn)
    .await?;
    Ok(())
}

/// Rewrite every activity module of a `jig_data` row from the bank.
pub async fn rederive_modules(
    conn: &mut PgConnection,
    jig_data_id: Uuid,
    bank: &QuestionBank,
) -> anyhow::Result<()> {
    let rows = sqlx::query!(
        //language=SQL
        r#"
select id, kind as "kind!: ModuleKind", contents
from jig_data_module
where jig_data_id = $1
order by "index"
for update
"#,
        jig_data_id,
    )
    .fetch_all(&mut *conn)
    .await?;

    for row in rows {
        if !shared::domain::jig::assess_review::is_activity_kind(row.kind) {
            continue;
        }
        let contents = row.contents;
        let body = ModuleBody::transform_response_kind(contents, row.kind)
            .with_context(|| format!("module {} can't be read", row.id))?;
        let body = bodies::rederive_body(body, bank);
        let is_complete = body.is_complete();
        let (_, contents) = ModuleBody::map_module_contents(&body)?;
        sqlx::query!(
            //language=SQL
            r#"
update jig_data_module set contents = $2, is_complete = $3, updated_at = now() where id = $1
"#,
            row.id,
            contents,
            is_complete,
        )
        .execute(&mut *conn)
        .await?;
    }
    Ok(())
}

/// The most characters in a question's source
const MAX_SOURCE_REF_CHARS: usize = 200;

/// Why a bank can't be saved
pub fn validate_questions(questions: &[QuestionInput]) -> Result<(), String> {
    use shared::domain::jig::assess_review::{
        MAX_ANSWER_CHARS, MAX_BANK_QUESTIONS, MAX_QUESTION_CHARS,
    };
    if questions.is_empty() || questions.len() > MAX_BANK_QUESTIONS {
        return Err(format!("A bank has 1 to {MAX_BANK_QUESTIONS} questions"));
    }
    let mut ids = std::collections::HashSet::new();
    let mut answers = std::collections::HashSet::new();
    for (n, q) in questions.iter().enumerate() {
        let n = n + 1;
        if !ids.insert(q.id) {
            return Err(format!("Question {n} repeats an id"));
        }
        let question = q.question.trim();
        let answer = q.answer.trim();
        if question.is_empty() || answer.is_empty() {
            return Err(format!("Question {n} needs a question and an answer"));
        }
        if question.chars().count() > MAX_QUESTION_CHARS {
            return Err(format!(
                "Question {n} is longer than {MAX_QUESTION_CHARS} characters"
            ));
        }
        if q.source_ref
            .as_deref()
            .is_some_and(|s| s.chars().count() > MAX_SOURCE_REF_CHARS)
        {
            return Err(format!(
                "The source of question {n} is longer than {MAX_SOURCE_REF_CHARS} characters"
            ));
        }
        if answer.chars().count() > MAX_ANSWER_CHARS {
            return Err(format!(
                "The answer to question {n} is longer than {MAX_ANSWER_CHARS} characters"
            ));
        }
        if !answers.insert(answer.to_lowercase()) {
            return Err(format!(
                "The answer to question {n} is used by another question"
            ));
        }
    }
    Ok(())
}

/// Outcome of saving a bank
pub enum SaveBank {
    /// Saved
    Saved(Box<QuestionBank>),
    /// The JIG doesn't exist or isn't an Assess & Review JIG
    NotFound,
}

/// Save the draft's bank from the teacher's questions and rewrite its activity modules, in one
/// transaction. The stored sources and brief are kept.
pub async fn save_bank(
    pool: &PgPool,
    jig_id: JigId,
    questions: Vec<QuestionInput>,
) -> anyhow::Result<SaveBank> {
    let mut txn = pool.begin().await?;
    super::lock(&mut txn, jig_id.0).await?;
    let Some(row) = get(&mut txn, jig_id, DraftOrLive::Draft).await? else {
        return Ok(SaveBank::NotFound);
    };
    if row.settings.is_none() {
        return Ok(SaveBank::NotFound);
    }
    // lock the bank row so two saves can't interleave
    sqlx::query!(
        r#"select 1 as "one" from jig_question_bank where jig_data_id = $1 for update"#,
        row.jig_data_id
    )
    .fetch_optional(&mut *txn)
    .await?;

    let mut bank = row.bank.unwrap_or_default();
    bank.questions = questions
        .into_iter()
        .map(|q| Question {
            id: q.id,
            question: q.question.trim().to_string(),
            answer: q.answer.trim().to_string(),
            fits: Vec::new(),
            source_ref: q
                .source_ref
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty()),
            audio: q.audio,
        })
        .collect();
    let language = bank.word_language();
    compute_fits(&mut bank.questions, language);

    write_bank(&mut txn, row.jig_data_id, &bank).await?;
    rederive_modules(&mut txn, row.jig_data_id, &bank).await?;
    touch_draft(&mut txn, row.jig_data_id).await?;
    txn.commit().await?;
    Ok(SaveBank::Saved(Box::new(bank)))
}

async fn touch_draft(conn: &mut PgConnection, jig_data_id: Uuid) -> anyhow::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"update jig_data set updated_at = now() where id = $1"#,
        jig_data_id
    )
    .execute(&mut *conn)
    .await?;
    Ok(())
}

/// Change the draft's settings; `false` if it isn't an Assess & Review JIG.
pub async fn update_settings(
    pool: &PgPool,
    jig_id: JigId,
    reshuffle_every_play: Option<bool>,
) -> anyhow::Result<Option<AssessReviewSettings>> {
    let mut txn = pool.begin().await?;
    super::lock(&mut txn, jig_id.0).await?;
    let Some(row) = get(&mut txn, jig_id, DraftOrLive::Draft).await? else {
        return Ok(None);
    };
    let Some(mut settings) = row.settings else {
        return Ok(None);
    };
    if let Some(reshuffle) = reshuffle_every_play {
        settings.reshuffle_every_play = reshuffle;
    }
    set_settings(&mut txn, row.jig_data_id, &settings).await?;
    touch_draft(&mut txn, row.jig_data_id).await?;
    txn.commit().await?;
    Ok(Some(settings))
}

/// Set the settings on a `jig_data` row
pub async fn set_settings(
    conn: &mut PgConnection,
    jig_data_id: Uuid,
    settings: &AssessReviewSettings,
) -> anyhow::Result<()> {
    sqlx::query!(
        //language=SQL
        r#"update jig_data set assess_review = $2 where id = $1"#,
        jig_data_id,
        serde_json::to_value(settings)?,
    )
    .execute(&mut *conn)
    .await?;
    Ok(())
}

/// Set the theme of the draft (when `module_ids` is `None`) and of the named or every module,
/// the cover included. `false` if the JIG isn't an Assess & Review JIG.
pub async fn set_theme(
    pool: &PgPool,
    jig_id: JigId,
    theme: ThemeId,
    module_ids: Option<Vec<ModuleId>>,
) -> anyhow::Result<bool> {
    let mut txn = pool.begin().await?;
    super::lock(&mut txn, jig_id.0).await?;
    let Some(row) = get(&mut txn, jig_id, DraftOrLive::Draft).await? else {
        return Ok(false);
    };
    if row.settings.is_none() {
        return Ok(false);
    }
    if module_ids.is_none() {
        sqlx::query!(
            //language=SQL
            r#"update jig_data set theme = $2 where id = $1"#,
            row.jig_data_id,
            theme as i16,
        )
        .execute(&mut *txn)
        .await?;
    }
    touch_draft(&mut txn, row.jig_data_id).await?;
    let ids: Option<Vec<Uuid>> = module_ids.map(|ids| ids.into_iter().map(|id| id.0).collect());
    let rows = sqlx::query!(
        //language=SQL
        r#"
select id, kind as "kind!: ModuleKind", contents
from jig_data_module
where jig_data_id = $1 and ($2::uuid[] is null or id = any($2))
for update
"#,
        row.jig_data_id,
        ids.as_deref(),
    )
    .fetch_all(&mut *txn)
    .await?;
    for module in rows {
        let contents = module.contents;
        let Ok(mut body) = ModuleBody::transform_response_kind(contents, module.kind) else {
            continue;
        };
        if !set_body_theme(&mut body, theme) {
            continue;
        }
        let (_, contents) = ModuleBody::map_module_contents(&body)?;
        sqlx::query!(
            //language=SQL
            r#"update jig_data_module set contents = $2, updated_at = now() where id = $1"#,
            module.id,
            contents,
        )
        .execute(&mut *txn)
        .await?;
    }
    txn.commit().await?;
    Ok(true)
}

/// Set a body's theme; `false` for a kind this doesn't handle.
fn set_body_theme(body: &mut ModuleBody, theme: ThemeId) -> bool {
    use shared::domain::module::body::BodyExt;
    match body {
        ModuleBody::Cover(data) => data.set_theme(theme),
        ModuleBody::CardQuiz(data) => data.set_theme(theme),
        ModuleBody::Matching(data) => data.set_theme(theme),
        ModuleBody::MemoryGame(data) => data.set_theme(theme),
        ModuleBody::Flashcards(data) => data.set_theme(theme),
        ModuleBody::WordPuzzles(data) => data.set_theme(theme),
        _ => return false,
    }
    true
}

/// The bank of the draft when the JIG is an Assess & Review JIG (an empty bank if none was
/// saved yet); `None` for an ordinary JIG.
pub async fn draft_bank_if_assess_review(
    conn: &mut PgConnection,
    draft_id: Uuid,
) -> anyhow::Result<Option<QuestionBank>> {
    let row = sqlx::query!(
        //language=SQL
        r#"
select jig_data.assess_review is not null as "is_ar!",
       jig_question_bank.bank as "bank?: Json<QuestionBank>"
from jig_data
left join jig_question_bank on jig_question_bank.jig_data_id = jig_data.id
where jig_data.id = $1
"#,
        draft_id,
    )
    .fetch_optional(&mut *conn)
    .await?;
    Ok(match row {
        Some(row) if row.is_ar => Some(row.bank.map(|b| b.0).unwrap_or_default()),
        _ => None,
    })
}

/// What an AI Creator build found when it wanted to start in an existing JIG.
pub enum StartBuild {
    /// The job was created
    Started(AiCreatorJobId),
    /// No such JIG
    NotFound,
    /// The JIG has modules, which the build would replace, or already has a build
    InUse,
}

/// Mark an empty JIG as Assess & Review, name it (unless the teacher has), and create its job,
/// in one transaction.
pub async fn start_build(
    pool: &PgPool,
    user_id: UserId,
    jig_id: JigId,
    display_name: &str,
    brief: &AssessReviewBrief,
    state: &serde_json::Value,
) -> anyhow::Result<StartBuild> {
    let mut txn = pool.begin().await?;
    super::lock(&mut txn, jig_id.0).await?;
    let Some(row) = get(&mut txn, jig_id, DraftOrLive::Draft).await? else {
        return Ok(StartBuild::NotFound);
    };
    // two builds of one JIG can't both start
    sqlx::query!(
        //language=SQL
        r#"select id from jig_data where id = $1 for update"#,
        row.jig_data_id
    )
    .fetch_one(&mut *txn)
    .await?;
    let in_use = sqlx::query_scalar!(
        //language=SQL
        r#"
select exists(select 1 from jig_data_module where jig_data_id = $1)
    or exists(
        select 1 from ai_creator_job
        where jig_id = $2 and coalesce((state->>'done')::boolean, false) = false
    ) as "in_use!"
"#,
        row.jig_data_id,
        jig_id.0,
    )
    .fetch_one(&mut *txn)
    .await?;
    if in_use {
        return Ok(StartBuild::InUse);
    }
    sqlx::query!(
        //language=SQL
        r#"
update jig_data
set display_name = case when trim(display_name) = '' then $2 else display_name end,
    language = $3,
    updated_at = now()
where id = $1
"#,
        row.jig_data_id,
        display_name,
        brief.language,
    )
    .execute(&mut *txn)
    .await?;
    crate::db::recycle_metadata(&mut txn, "jig_data", row.jig_data_id, &brief.age_ranges).await?;
    set_settings(
        &mut txn,
        row.jig_data_id,
        &AssessReviewSettings {
            reshuffle_every_play: true,
            topic: brief.topic_text(),
        },
    )
    .await?;
    let job_id = crate::db::ai_creator::create_job(&mut txn, user_id, jig_id, brief, state).await?;
    txn.commit().await?;
    Ok(StartBuild::Started(job_id))
}

/// Save the bank an AI Creator build wrote on the JIG's draft, for the teacher to review.
pub async fn save_built_bank(
    pool: &PgPool,
    jig_id: JigId,
    bank: &QuestionBank,
) -> anyhow::Result<()> {
    let mut conn = pool.acquire().await?;
    let row = get(&mut conn, jig_id, DraftOrLive::Draft)
        .await?
        .context("the JIG has no draft")?;
    write_bank(&mut conn, row.jig_data_id, bank).await
}

/// Delete an unfinished build's job and make its JIG an ordinary JIG again.
pub async fn cancel_build(
    pool: &PgPool,
    jig_id: JigId,
    job_id: AiCreatorJobId,
) -> anyhow::Result<()> {
    let mut txn = pool.begin().await?;
    super::lock(&mut txn, jig_id.0).await?;
    sqlx::query!(
        //language=SQL
        r#"delete from ai_creator_job where id = $1"#,
        job_id.0
    )
    .execute(&mut *txn)
    .await?;
    if let Some(row) = get(&mut txn, jig_id, DraftOrLive::Draft).await? {
        sqlx::query!(
            //language=SQL
            r#"delete from jig_question_bank where jig_data_id = $1"#,
            row.jig_data_id
        )
        .execute(&mut *txn)
        .await?;
        sqlx::query!(
            //language=SQL
            r#"update jig_data set assess_review = null, updated_at = now() where id = $1"#,
            row.jig_data_id
        )
        .execute(&mut *txn)
        .await?;
    }
    txn.commit().await?;
    Ok(())
}

/// The JIG fields an AI Creator build fills in.
pub struct BuildFields {
    /// The theme of the JIG and every module
    pub theme: ThemeId,
    /// Two sentences for teachers
    pub description: String,
    /// The topic and "Assess & Review"
    pub other_keywords: String,
    /// Right to left for Hebrew
    pub direction: shared::domain::jig::TextDirection,
}

/// The last build step, in one transaction: replace the draft's modules with `modules`
/// (cover first), save the bank and the settings, and fill in the JIG fields. Running it again
/// gives the same result, so a retried step never adds modules twice.
pub async fn finalize_build(
    pool: &PgPool,
    jig_id: JigId,
    bank: &QuestionBank,
    settings: &AssessReviewSettings,
    modules: &[ModuleBody],
    fields: BuildFields,
) -> anyhow::Result<()> {
    let mut txn = pool.begin().await?;
    super::lock(&mut txn, jig_id.0).await?;
    let row = get(&mut txn, jig_id, DraftOrLive::Draft)
        .await?
        .context("the JIG has no draft")?;
    // a build retried while an editor saves must not interleave with it
    sqlx::query!(
        //language=SQL
        r#"select id from jig_data where id = $1 for update"#,
        row.jig_data_id
    )
    .fetch_one(&mut *txn)
    .await?;
    sqlx::query!(
        //language=SQL
        r#"delete from jig_data_module where jig_data_id = $1"#,
        row.jig_data_id
    )
    .execute(&mut *txn)
    .await?;
    for body in modules {
        super::module::insert(&mut txn, Some(row.jig_data_id), body, body.is_complete()).await?;
    }
    write_bank(&mut txn, row.jig_data_id, bank).await?;
    set_settings(&mut txn, row.jig_data_id, settings).await?;
    sqlx::query!(
        //language=SQL
        r#"
update jig_data
set description = $2,
    other_keywords = $3,
    theme = $4,
    direction = $5,
    scoring = true,
    updated_at = now()
where id = $1
"#,
        row.jig_data_id,
        fields.description,
        fields.other_keywords,
        fields.theme as i16,
        fields.direction as i16,
    )
    .execute(&mut *txn)
    .await?;
    txn.commit().await?;
    Ok(())
}
