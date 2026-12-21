//! AI Creator: the chat that collects a brief, and the build that turns it into an Assess &
//! Review JIG.
//!
//! - The chat is stateless: the client sends the brief and history each turn. The next step
//!   is picked from the brief alone ([`next_step`]); the model only runs on typed text, for the
//!   source estimate (ARX1) and for the theme on the first `Ready` turn.
//! - The build is a job advanced one unit of work per request ([`advance`]): read sources,
//!   write the bank in batches of [`BATCH`], check it, prepare the activities, build the JIG.
//!   A lease on the job row keeps two tabs from running it at once, without holding a database
//!   connection during a model call. No background task: the API runs on Cloud Run.
//! - Every model call asks for one JSON object; a reply that can't be used is retried once.
//!
//! Generic over [`ChatModel`], so tests use [`fake::FakeChat`] and never call the API.

pub mod fake;
pub mod hebcal;
pub mod prompts;
pub mod sources;

use std::collections::HashSet;

use serde::{de::DeserializeOwned, Deserialize, Serialize};
use serde_json::{json, Value};
use shared::{
    config::RemoteTarget,
    domain::{
        ai_creator::{
            AiCreatorJobId, BuildError, BuildResponse, BuildStatus, ChatMessage, ChatRequest,
            ChatResponse, ChatStep, LatestQuestion, ProposedBank, MAX_BRIEF_PDF_BYTES,
            MAX_CHAT_MESSAGES, MAX_CHAT_MESSAGE_CHARS, MAX_SOURCES,
        },
        asset::DraftOrLive,
        jig::{
            assess_review::{
                bodies, compute_fits, min_questions_for, themes, AssessReviewBrief,
                AssessReviewSettings, Difficulty, Question, QuestionBank, QuestionId, SourceKind,
                SourceSummary, ACTIVITY_KINDS, JIG_TYPE_ASSESS_REVIEW, MAX_ANSWER_CHARS,
                MAX_QUESTION_CHARS, MAX_QUESTION_COUNT, MIN_QUESTION_COUNT,
            },
            JigId, JigPlayerSettings, TextDirection,
        },
        meta::AgeRangeId,
        module::{
            body::{
                word_puzzles::{
                    validate_word_with_limits, AgeBand, WordLanguage, SUGGESTION_LENGTH_LIMITS,
                },
                ThemeId,
            },
            ModuleBody, ModuleKind,
        },
        user::UserId,
    },
    error::ServiceKindError,
};
use sqlx::PgPool;
use uuid::Uuid;

use crate::{
    db,
    error::AiCreator as Error,
    service::claude::extract_json,
    service::claude_tools::{
        cost_micro_usd, ChatError, ChatModel, ChatRequest as ModelRequest,
        ChatResponse as ModelResponse, ClaudeTools,
    },
};

use fake::FakeChat;

/// The model for checks, estimates and picks
pub const AI_CREATOR_FAST_MODEL: &str = "claude-haiku-5-5";
/// Questions written per `advance`
pub const BATCH: usize = 10;
/// A PDF with more pages than this is sent as text only
const MAX_DOCUMENT_PAGES: i32 = 100;
/// Most characters of material sent in one call
const MAX_MATERIAL_CHARS: usize = 60_000;
/// Most characters of a topic
const MAX_TOPIC_CHARS: usize = 200;

/// Whether AI calls are scripted (`AI_CREATOR_MOCK=1`)
#[must_use]
pub fn is_mock() -> bool {
    std::env::var("AI_CREATOR_MOCK").is_ok_and(|v| v.trim() == "1")
}

/// The real client or the fake.
pub enum AnyChat {
    /// The Claude API
    Claude(ClaudeTools),
    /// Scripted answers
    Fake(FakeChat),
}

impl ChatModel for AnyChat {
    fn model(&self) -> &str {
        match self {
            Self::Claude(model) => model.model(),
            Self::Fake(model) => model.model(),
        }
    }

    async fn send(&self, request: &ModelRequest) -> Result<ModelResponse, ChatError> {
        match self {
            Self::Claude(model) => model.send(request).await,
            Self::Fake(model) => model.send(request).await,
        }
    }
}

/// The two models: one writes, the fast one checks, estimates and picks.
pub struct Models<M> {
    /// Writes the questions (`ANTHROPIC_MODEL`)
    pub writer: M,
    /// [`AI_CREATOR_FAST_MODEL`]
    pub fast: M,
}

impl Models<AnyChat> {
    /// The models from the settings; fakes with `AI_CREATOR_MOCK=1`; `Err` (501) without a key.
    pub fn from_settings(settings: &ji_core::settings::RuntimeSettings) -> Result<Self, Error> {
        if is_mock() {
            return Ok(Self {
                writer: AnyChat::Fake(FakeChat::new(&settings.anthropic_model)),
                fast: AnyChat::Fake(FakeChat::new(AI_CREATOR_FAST_MODEL)),
            });
        }
        let key = settings.anthropic_api_key.as_deref();
        let writer = ClaudeTools::new(key, &settings.anthropic_model);
        let fast = ClaudeTools::new(key, AI_CREATOR_FAST_MODEL);
        match (writer, fast) {
            (Some(writer), Some(fast)) => Ok(Self {
                writer: AnyChat::Claude(writer),
                fast: AnyChat::Claude(fast),
            }),
            _ => Err(Error::DisabledService(ServiceKindError::Claude)),
        }
    }
}

/// Why a model call failed
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CallError {
    /// The API failed or timed out
    Upstream,
    /// Two replies that couldn't be used (no JSON in the asked shape, refusal, cut off)
    Invalid,
}

impl From<CallError> for Error {
    fn from(_: CallError) -> Self {
        Self::BadGateway
    }
}

/// One model call that returns a JSON object of type `T`. `documents` go before the text.
/// Adds the call's cost to `cost`.
pub async fn call_json<M: ChatModel, T: DeserializeOwned>(
    model: &M,
    task: &str,
    input: &Value,
    documents: &[Value],
    cost: &mut i64,
) -> Result<T, CallError> {
    let mut text = prompts::input(input);
    for attempt in 0..2 {
        let mut content: Vec<Value> = documents.to_vec();
        content.push(json!({ "type": "text", "text": text }));
        let request = ModelRequest {
            system: prompts::system(task),
            messages: vec![json!({ "role": "user", "content": content })],
            tools: Vec::new(),
        };
        let response = model.send(&request).await.map_err(|err| {
            log::warn!("AI Creator model call failed: {err:?}");
            CallError::Upstream
        })?;
        *cost += cost_micro_usd(model.model(), response.input_tokens, response.output_tokens);
        let usable = !matches!(response.stop_reason.as_str(), "refusal" | "max_tokens");
        let reply = response.text();
        if usable && !reply.is_empty() {
            if let Some(parsed) = extract_json::<T>(&reply) {
                return Ok(parsed);
            }
        }
        log::warn!(
            "AI Creator: unusable reply to {} (stop_reason {}), attempt {attempt}",
            prompts::task_of(&request.system),
            response.stop_reason
        );
        text = format!(
            "{}\nYour last reply was not valid JSON in the requested shape. Reply again with only the JSON object.",
            prompts::input(input)
        );
    }
    Err(CallError::Invalid)
}

// ---------------------------------------------------------------------------------------------
// The brief
// ---------------------------------------------------------------------------------------------

/// The activities a brief may have
fn allowed_activities(remote_target: RemoteTarget) -> Vec<ModuleKind> {
    ACTIVITY_KINDS
        .into_iter()
        .filter(|kind| *kind != ModuleKind::WordPuzzles || remote_target.word_puzzles_enabled())
        .collect()
}

fn clean_topic(topic: &str) -> Option<String> {
    let topic = topic.split_whitespace().collect::<Vec<_>>().join(" ");
    let topic: String = topic.chars().take(MAX_TOPIC_CHARS).collect();
    (!topic.is_empty()).then_some(topic)
}

/// Make a brief from the client safe: known values only, within limits.
#[must_use]
pub fn sanitize_brief(
    mut brief: AssessReviewBrief,
    age_range_ids: &[Uuid],
    remote_target: RemoteTarget,
) -> AssessReviewBrief {
    if brief.jig_type.as_deref() != Some(JIG_TYPE_ASSESS_REVIEW) {
        brief.jig_type = None;
    }
    brief.topic = brief.topic.as_deref().and_then(clean_topic);
    let mut seen = HashSet::new();
    brief
        .age_ranges
        .retain(|id| age_range_ids.contains(&id.0) && seen.insert(*id));
    brief.sources.truncate(MAX_SOURCES);
    brief.source_ids.truncate(MAX_SOURCES);
    brief.question_count = brief
        .question_count
        .map(|count| count.clamp(MIN_QUESTION_COUNT, MAX_QUESTION_COUNT));
    let allowed = allowed_activities(remote_target);
    let mut activities = Vec::new();
    for kind in brief.activities {
        if allowed.contains(&kind) && !activities.contains(&kind) {
            activities.push(kind);
        }
    }
    brief.activities = activities;
    if !matches!(brief.language.as_str(), "en" | "he") {
        brief.language = "en".into();
    }
    brief.age_band = brief
        .age_band
        .filter(|band| AgeBand::from_str_id(band).is_some());
    brief.source_capacity = brief.source_capacity.map(|c| c.min(MAX_QUESTION_COUNT));
    brief
}

/// The next chat step, from the brief alone (§6.2; the rule is shared with the frontend)
#[must_use]
pub fn next_step(brief: &AssessReviewBrief) -> ChatStep {
    ChatStep::for_brief(brief)
}

#[derive(Deserialize, Default)]
struct ChatReply {
    #[serde(default)]
    updates: Value,
    #[serde(default)]
    assistant_text: Option<String>,
    #[serde(default)]
    chips: Vec<String>,
}

/// Apply the fields the model read from the teacher's message (validated).
fn apply_updates(
    brief: &mut AssessReviewBrief,
    updates: &Value,
    age_range_ids: &[Uuid],
    remote_target: RemoteTarget,
) {
    if let Some(topic) = updates["topic"].as_str().and_then(clean_topic) {
        if brief.topic.as_deref() != Some(topic.as_str()) {
            brief.topic = Some(topic);
            // a new topic gets a new theme
            brief.theme = None;
        }
    }
    if let Some(ids) = updates["age_range_ids"].as_array() {
        let ids: Vec<AgeRangeId> = ids
            .iter()
            .filter_map(|id| id.as_str()?.parse::<Uuid>().ok())
            .filter(|id| age_range_ids.contains(id))
            .map(AgeRangeId)
            .collect();
        if !ids.is_empty() {
            brief.age_ranges = ids;
        }
    }
    if let Some(band) = updates["age_band"]
        .as_str()
        .filter(|band| AgeBand::from_str_id(band).is_some())
    {
        brief.age_band = Some(band.to_owned());
    }
    if let Some(count) = updates["question_count"].as_u64() {
        brief.question_count = Some(
            (count.min(u64::from(u8::MAX)) as u8).clamp(MIN_QUESTION_COUNT, MAX_QUESTION_COUNT),
        );
    }
    if let Some(kinds) = updates["activities"].as_array() {
        let allowed = allowed_activities(remote_target);
        let mut activities = Vec::new();
        for kind in kinds {
            if let Ok(kind) = serde_json::from_value::<ModuleKind>(kind.clone()) {
                if allowed.contains(&kind) && !activities.contains(&kind) {
                    activities.push(kind);
                }
            }
        }
        if !activities.is_empty() {
            brief.activities = activities;
        }
    }
    if let Ok(difficulty) = serde_json::from_value::<Difficulty>(updates["difficulty"].clone()) {
        brief.difficulty = Some(difficulty);
    }
    if let Some(language) = updates["language"]
        .as_str()
        .filter(|l| matches!(*l, "en" | "he"))
    {
        language.clone_into(&mut brief.language);
    }
}

fn age_names(brief: &AssessReviewBrief, age_ranges: &[(Uuid, String)]) -> Vec<String> {
    brief
        .age_ranges
        .iter()
        .filter_map(|id| {
            age_ranges
                .iter()
                .find(|(range, _)| *range == id.0)
                .map(|(_, name)| name.clone())
        })
        .collect()
}

#[derive(Deserialize)]
struct ThemeReply {
    #[serde(default)]
    theme: String,
    #[serde(default)]
    description: Option<String>,
}

/// Pick a theme for the brief (and write the description when asked). Never fails: an invalid
/// answer or a failed call gives `jigzi` and no description.
pub async fn pick_theme<M: ChatModel>(
    fast: &M,
    brief: &AssessReviewBrief,
    age_names: &[String],
    write_description: bool,
    cost: &mut i64,
) -> (ThemeId, Option<String>) {
    let input = json!({
        "topic": brief.topic_text(),
        "age_ranges": age_names,
        "language": brief.language,
        "write_description": write_description,
        "themes": themes::THEMES
            .iter()
            .map(|t| format!("{} · {} · {}", t.str_id(), t.label_en, t.category.label()))
            .collect::<Vec<_>>(),
    });
    match call_json::<_, ThemeReply>(fast, prompts::THEME, &input, &[], cost).await {
        Ok(reply) => (
            themes::theme_by_str_id(&reply.theme).unwrap_or(ThemeId::Jigzi),
            reply
                .description
                .map(|d| d.trim().chars().take(600).collect::<String>())
                .filter(|d| !d.is_empty()),
        ),
        Err(_) => (ThemeId::Jigzi, None),
    }
}

/// Material for a prompt: each source's name, kind and text, within [`MAX_MATERIAL_CHARS`]
/// in all. With `documents`, PDFs that go as document blocks send no text.
fn material(sources: &[db::ai_creator::StoredSource], skip_text_of: &[Uuid]) -> Vec<Value> {
    let per_source = MAX_MATERIAL_CHARS / sources.len().max(1);
    sources
        .iter()
        .map(|source| {
            let mut entry = json!({ "name": source.name, "kind": source.kind });
            if !skip_text_of.contains(&source.id) {
                entry["text"] = json!(source.text.chars().take(per_source).collect::<String>());
            }
            entry
        })
        .collect()
}

#[derive(Deserialize, Debug)]
struct EstimateReply {
    count: u64,
}

/// The fast model reads a typed message: it updates the brief and gives the reply text and chips.
async fn interpret_message<M: ChatModel>(
    models: &Models<M>,
    brief: &mut AssessReviewBrief,
    age_ranges: &[(Uuid, String)],
    history: &[ChatMessage],
    user_text: &str,
    remote_target: RemoteTarget,
    cost: &mut i64,
) -> Result<(Option<String>, Vec<String>), Error> {
    let input = json!({
        "brief": brief,
        "step": next_step(brief),
        "age_ranges": age_ranges
            .iter()
            .map(|(id, name)| json!({ "id": id, "name": name }))
            .collect::<Vec<_>>(),
        "recent": history
            .iter()
            .rev()
            .take(10)
            .rev()
            .map(|m| json!({ "role": m.role, "text": m.text }))
            .collect::<Vec<_>>(),
        "message": user_text,
    });
    let reply: ChatReply = call_json(&models.fast, prompts::CHAT, &input, &[], cost).await?;
    let age_ids: Vec<Uuid> = age_ranges.iter().map(|(id, _)| *id).collect();
    apply_updates(brief, &reply.updates, &age_ids, remote_target);
    let assistant_text = reply
        .assistant_text
        .map(|text| text.trim().chars().take(1_000).collect::<String>())
        .filter(|text| !text.is_empty());
    let chips = reply
        .chips
        .into_iter()
        .map(|chip| chip.trim().chars().take(40).collect::<String>())
        .filter(|chip| !chip.is_empty())
        .take(4)
        .collect();
    Ok((assistant_text, chips))
}

/// One chat turn (§6.2).
pub async fn chat<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    remote_target: RemoteTarget,
    req: ChatRequest,
) -> Result<ChatResponse, Error> {
    let user_text = req.user_text.trim().to_owned();
    if user_text.chars().count() > MAX_CHAT_MESSAGE_CHARS {
        return Err(Error::BadRequest(format!(
            "A message can have at most {MAX_CHAT_MESSAGE_CHARS} characters"
        )));
    }
    let history: Vec<ChatMessage> = req
        .messages
        .into_iter()
        .rev()
        .take(MAX_CHAT_MESSAGES)
        .rev()
        .map(|mut message| {
            message.text = message.text.chars().take(MAX_CHAT_MESSAGE_CHARS).collect();
            message
        })
        .collect();

    let age_ranges = db::ai_creator::age_ranges(db).await?;
    let age_ids: Vec<Uuid> = age_ranges.iter().map(|(id, _)| *id).collect();
    let mut brief = sanitize_brief(req.brief, &age_ids, remote_target);
    let mut cost = 0;

    let (assistant_text, chips) = if req.typed && !user_text.is_empty() {
        interpret_message(
            models,
            &mut brief,
            &age_ranges,
            &history,
            &user_text,
            remote_target,
            &mut cost,
        )
        .await?
    } else {
        (None, Vec::new())
    };

    // §6.5: how many questions the sources support, once per set of sources
    if brief.question_count.is_some()
        && !brief.source_ids.is_empty()
        && !brief.allow_general_knowledge
        && brief.source_capacity.is_none()
    {
        let sources = db::ai_creator::get_sources(db, user_id, &brief.source_ids).await?;
        if !sources.is_empty() {
            let input = json!({ "material": material(&sources, &[]) });
            match call_json::<_, EstimateReply>(
                &models.fast,
                prompts::ESTIMATE,
                &input,
                &[],
                &mut cost,
            )
            .await
            {
                Ok(reply) => {
                    brief.source_capacity =
                        Some(reply.count.min(u64::from(MAX_QUESTION_COUNT)) as u8);
                }
                Err(err) => log::warn!("AI Creator: estimate failed ({err:?}); skipping the check"),
            }
        }
    }

    let step = next_step(&brief);
    let recommended_count = (step == ChatStep::ShortLesson).then(|| {
        brief
            .source_capacity
            .unwrap_or(MIN_QUESTION_COUNT)
            .max(MIN_QUESTION_COUNT)
    });
    if step == ChatStep::Ready && brief.theme.is_none() {
        let names = age_names(&brief, &age_ranges);
        let (theme, _) = pick_theme(&models.fast, &brief, &names, false, &mut cost).await;
        brief.theme = Some(theme);
    }
    if cost > 0 {
        log::info!("AI Creator chat turn cost {cost} µ$");
    }
    let missing = brief.missing();
    Ok(ChatResponse {
        step,
        assistant_text,
        chips,
        theme_preview: if step == ChatStep::Ready {
            brief.theme
        } else {
            None
        },
        ready: missing.is_empty(),
        missing,
        recommended_count,
        brief,
    })
}

// ---------------------------------------------------------------------------------------------
// The build
// ---------------------------------------------------------------------------------------------

/// A build job's state, stored as JSON on the job row.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct JobState {
    /// The current step, 1–5
    pub step: u8,
    /// The questions so far
    pub questions: Vec<Question>,
    /// Step 3 is done
    pub checked: bool,
    /// Batches in a row that added nothing
    pub empty_batches: u8,
    /// Pages of the sources
    pub pages: Option<u32>,
    /// Activities built
    pub activities: u32,
    /// Finished
    pub done: bool,
    /// The last failure
    pub error: Option<BuildError>,
    /// Model cost so far, in micro-dollars
    pub cost_micro_usd: i64,
    /// The Word Puzzles age band used
    pub age_band: Option<String>,
    /// Selected activities dropped for too few fitting questions
    pub dropped: Vec<ModuleKind>,
}

/// The display name of a built JIG
#[must_use]
pub fn jig_name(brief: &AssessReviewBrief) -> String {
    format!("{} — Assess & Review", brief.topic_text())
}

/// Create the JIG and a job from a complete brief.
pub async fn build(
    db: &PgPool,
    user_id: UserId,
    remote_target: RemoteTarget,
    brief: AssessReviewBrief,
) -> Result<BuildResponse, Error> {
    let age_ranges = db::ai_creator::age_ranges(db).await?;
    let age_ids: Vec<Uuid> = age_ranges.iter().map(|(id, _)| *id).collect();
    let mut brief = sanitize_brief(brief, &age_ids, remote_target);
    if brief.jig_type.as_deref() != Some(JIG_TYPE_ASSESS_REVIEW) || !brief.missing().is_empty() {
        return Err(Error::BadRequest("The brief isn't complete".into()));
    }
    db::jig::authz(db, user_id, None).await?;
    if brief.source_ids.is_empty() {
        brief.sources.clear();
    } else {
        let (pdf_bytes, count) =
            db::ai_creator::source_totals(db, user_id, &brief.source_ids).await?;
        if count as usize != brief.source_ids.len() {
            return Err(Error::BadRequest(
                "A source has expired or isn't yours; add it again".into(),
            ));
        }
        if pdf_bytes as usize > MAX_BRIEF_PDF_BYTES {
            return Err(Error::FileTooLarge);
        }
    }

    let jig_id = db::jig::create(
        db,
        &jig_name(&brief),
        &[],
        &brief.age_ranges,
        &[],
        user_id,
        &brief.language,
        "",
        &JigPlayerSettings::default(),
    )
    .await
    .map_err(|err| match err {
        db::jig::CreateJigError::LimitReached => Error::JigLimitReached,
        db::jig::CreateJigError::Sqlx(e) => Error::InternalServerError(e.into()),
        db::jig::CreateJigError::DefaultModules(e) => Error::InternalServerError(e.into()),
        db::jig::CreateJigError::InternalServerError(e) => Error::InternalServerError(e),
    })?;

    let mut conn = db.acquire().await?;
    let row = db::jig::assess_review::get(&mut conn, jig_id, DraftOrLive::Draft)
        .await?
        .ok_or_else(|| Error::InternalServerError(anyhow::anyhow!("the new JIG has no draft")))?;
    db::jig::assess_review::set_settings(
        &mut conn,
        row.jig_data_id,
        &AssessReviewSettings {
            reshuffle_every_play: true,
            topic: brief.topic_text(),
        },
    )
    .await?;
    drop(conn);

    let state = JobState {
        step: 1,
        ..Default::default()
    };
    let job_id =
        db::ai_creator::create_job(db, user_id, jig_id, &brief, &serde_json::to_value(&state)?)
            .await?;
    Ok(BuildResponse { jig_id, job_id })
}

/// A build's status, from its state
#[must_use]
pub fn status(jig_id: JigId, brief: &AssessReviewBrief, state: &JobState) -> BuildStatus {
    let written = state.questions.len() as u32;
    let latest = state
        .questions
        .iter()
        .enumerate()
        .rev()
        .take(5)
        .rev()
        .map(|(i, q)| LatestQuestion {
            n: i as u32 + 1,
            question: q.question.clone(),
            answer: q.answer.clone(),
        })
        .collect();
    BuildStatus {
        jig_id,
        step: state.step.clamp(1, 5),
        questions_written: written,
        questions_checked: if state.checked { written } else { 0 },
        total: if state.checked {
            written
        } else {
            u32::from(brief.question_count.unwrap_or_default())
        },
        latest,
        done: state.done,
        error: state.error.clone(),
        pages: state.pages,
        activities: state.activities,
    }
}

fn read_state(value: &Value) -> JobState {
    let mut state: JobState = serde_json::from_value(value.clone()).unwrap_or_default();
    if state.step == 0 {
        state.step = 1;
    }
    state
}

/// A build's status, read-only
pub async fn get_status(
    db: &PgPool,
    user_id: UserId,
    job_id: AiCreatorJobId,
) -> Result<BuildStatus, Error> {
    let job = db::ai_creator::get_job(db, user_id, job_id)
        .await?
        .ok_or(Error::NotFound)?;
    Ok(status(job.jig_id, &job.brief, &read_state(&job.state)))
}

/// Why a step failed
#[derive(Debug)]
enum StepError {
    Call(CallError),
    NoQuestions,
    Internal(anyhow::Error),
}

impl StepError {
    const fn code(&self) -> &'static str {
        match self {
            Self::Call(CallError::Upstream) => "upstream",
            Self::Call(CallError::Invalid) => "invalid_reply",
            Self::NoQuestions => "no_questions",
            Self::Internal(_) => "internal",
        }
    }
}

impl From<CallError> for StepError {
    fn from(err: CallError) -> Self {
        Self::Call(err)
    }
}

impl<E: Into<anyhow::Error>> From<E> for StepError {
    fn from(err: E) -> Self {
        Self::Internal(err.into())
    }
}

/// Do the build's next unit of work (§6.3) and return the status. A failure is saved in the
/// status and the next call retries the step.
pub async fn advance<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    job_id: AiCreatorJobId,
) -> Result<BuildStatus, Error> {
    let Some(job) = db::ai_creator::claim_job(db, user_id, job_id).await? else {
        // missing, or another request holds the lease: report where it is
        return get_status(db, user_id, job_id).await;
    };
    let mut state = read_state(&job.state);
    if !state.done {
        state.error = None;
        if let Err(err) = run_step(db, models, user_id, &job, &mut state).await {
            if let StepError::Internal(e) = &err {
                log::error!("AI Creator build step {} failed: {e:?}", state.step);
            } else {
                log::warn!("AI Creator build step {} failed: {err:?}", state.step);
            }
            state.error = Some(BuildError {
                code: err.code().to_owned(),
                saved_count: state.questions.len() as u32,
            });
        }
    }
    db::ai_creator::save_job(db, job.id, &serde_json::to_value(&state)?).await?;
    Ok(status(job.jig_id, &job.brief, &state))
}

#[derive(Deserialize)]
struct WrittenQuestion {
    #[serde(default)]
    question: String,
    #[serde(default)]
    answer: String,
    #[serde(default)]
    source_ref: Option<String>,
}

#[derive(Deserialize)]
struct QuestionsReply {
    #[serde(default)]
    questions: Vec<WrittenQuestion>,
}

#[derive(Deserialize)]
struct CheckedQuestion {
    id: QuestionId,
    #[serde(default)]
    question: String,
    #[serde(default)]
    answer: String,
    #[serde(default)]
    remove: bool,
}

#[derive(Deserialize)]
struct CheckReply {
    #[serde(default)]
    questions: Vec<CheckedQuestion>,
}

#[derive(Deserialize)]
struct AgeBandReply {
    #[serde(default)]
    age_band: String,
}

fn valid_text(text: &str, max: usize) -> Option<String> {
    let text = text.split_whitespace().collect::<Vec<_>>().join(" ");
    (!text.is_empty() && text.chars().count() <= max).then_some(text)
}

fn clean_source_ref(source_ref: Option<String>) -> Option<String> {
    source_ref
        .map(|s| s.trim().chars().take(200).collect::<String>())
        .filter(|s| !s.is_empty() && s != "null")
}

/// Drop later questions whose answer repeats an earlier one (case-insensitive)
fn dedupe_answers(questions: &mut Vec<Question>) {
    let mut seen = HashSet::new();
    questions.retain(|q| seen.insert(q.answer.trim().to_lowercase()));
}

fn summaries(sources: &[db::ai_creator::StoredSource]) -> Vec<SourceSummary> {
    sources
        .iter()
        .map(|s| SourceSummary {
            name: s.name.clone(),
            kind: SourceKind::from_str_id(&s.kind).unwrap_or(SourceKind::Text),
            pages: s.pages.map(|p| p.max(0) as u32),
        })
        .collect()
}

/// The PDF document blocks for the first batch
fn document_blocks(sources: &[db::ai_creator::StoredSource]) -> (Vec<Value>, Vec<Uuid>) {
    let mut blocks = Vec::new();
    let mut ids = Vec::new();
    for source in sources {
        let small_enough = source.pages.is_some_and(|p| p <= MAX_DOCUMENT_PAGES);
        if let (true, Some(bytes), true) = (source.kind == "pdf", &source.bytes, small_enough) {
            blocks.push(json!({
                "type": "document",
                "source": {
                    "type": "base64",
                    "media_type": "application/pdf",
                    "data": base64::encode(bytes),
                },
                "title": source.name,
            }));
            ids.push(source.id);
        }
    }
    (blocks, ids)
}

// one arm per build step: a long but flat match
#[allow(clippy::too_many_lines)]
async fn run_step<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    job: &db::ai_creator::JobRow,
    state: &mut JobState,
) -> Result<(), StepError> {
    let brief = &job.brief;
    let age_ranges = db::ai_creator::age_ranges(db).await?;
    let names = age_names(brief, &age_ranges);
    let target = brief.question_count.unwrap_or(MIN_QUESTION_COUNT) as usize;
    let one_word = brief.activities.contains(&ModuleKind::WordPuzzles);
    let mut cost = 0;

    let result = async {
        match state.step {
            // 1. Read the sources
            1 => {
                let sources = db::ai_creator::get_sources(db, user_id, &job.source_ids).await?;
                let pages: i32 = sources.iter().filter_map(|s| s.pages).sum();
                state.pages = (pages > 0).then_some(pages as u32);
                state.step = 2;
            }
            // 2. Write the bank, one batch at a time
            2 => {
                let sources = db::ai_creator::get_sources(db, user_id, &job.source_ids).await?;
                let first_batch = state.questions.is_empty();
                let (documents, as_documents) = if first_batch {
                    document_blocks(&sources)
                } else {
                    (Vec::new(), Vec::new())
                };
                let want = (target.saturating_sub(state.questions.len())).min(BATCH);
                let input = json!({
                    "topic": brief.topic_text(),
                    "age_ranges": names,
                    "difficulty": brief.difficulty.unwrap_or(Difficulty::Medium),
                    "language": if brief.language == "he" { "Hebrew" } else { "English" },
                    "count": want,
                    "already": state
                        .questions
                        .iter()
                        .map(|q| json!({ "question": q.question, "answer": q.answer }))
                        .collect::<Vec<_>>(),
                    "one_word_answers": one_word,
                    "general_knowledge": brief.allow_general_knowledge || sources.is_empty(),
                    "material": material(&sources, &as_documents),
                });
                let reply: QuestionsReply =
                    call_json(&models.writer, prompts::QUESTIONS, &input, &documents, &mut cost)
                        .await?;
                let mut answers: HashSet<String> = state
                    .questions
                    .iter()
                    .map(|q| q.answer.to_lowercase())
                    .collect();
                let mut added = 0;
                for written in reply.questions {
                    if added >= want {
                        break;
                    }
                    let (Some(question), Some(answer)) = (
                        valid_text(&written.question, MAX_QUESTION_CHARS),
                        valid_text(&written.answer, MAX_ANSWER_CHARS),
                    ) else {
                        continue;
                    };
                    if !answers.insert(answer.to_lowercase()) {
                        continue;
                    }
                    state.questions.push(Question {
                        id: QuestionId(Uuid::new_v4()),
                        question,
                        answer,
                        fits: Vec::new(),
                        source_ref: if sources.is_empty() {
                            None
                        } else {
                            clean_source_ref(written.source_ref)
                        },
                    });
                    added += 1;
                }
                if added == 0 {
                    state.empty_batches += 1;
                    if state.empty_batches >= 2 {
                        state.empty_batches = 0;
                        return Err(StepError::NoQuestions);
                    }
                } else {
                    state.empty_batches = 0;
                }
                if state.questions.len() >= target {
                    state.step = 3;
                }
            }
            // 3. Check every answer
            3 => {
                let input = json!({
                    "topic": brief.topic_text(),
                    "age_ranges": names,
                    "language": if brief.language == "he" { "Hebrew" } else { "English" },
                    "questions": state
                        .questions
                        .iter()
                        .map(|q| json!({ "id": q.id, "question": q.question, "answer": q.answer }))
                        .collect::<Vec<_>>(),
                });
                let reply: CheckReply =
                    call_json(&models.fast, prompts::CHECK, &input, &[], &mut cost).await?;
                let mut removed = HashSet::new();
                for checked in reply.questions {
                    let Some(question) = state.questions.iter_mut().find(|q| q.id == checked.id)
                    else {
                        continue;
                    };
                    if checked.remove {
                        removed.insert(checked.id);
                        continue;
                    }
                    if let Some(text) = valid_text(&checked.question, MAX_QUESTION_CHARS) {
                        question.question = text;
                    }
                    if let Some(answer) = valid_text(&checked.answer, MAX_ANSWER_CHARS) {
                        question.answer = answer;
                    }
                }
                state.questions.retain(|q| !removed.contains(&q.id));
                dedupe_answers(&mut state.questions);
                if state.questions.is_empty() {
                    return Err(StepError::NoQuestions);
                }
                state.checked = true;
                state.step = 4;
            }
            // 4. Prepare the activities
            4 => {
                let language =
                    WordLanguage::from_code(&brief.language).unwrap_or(WordLanguage::English);
                compute_fits(&mut state.questions, language);
                let mut age_band = brief.age_band.clone();
                if age_band.is_none() {
                    let input = json!({ "age_ranges": names });
                    age_band = call_json::<_, AgeBandReply>(
                        &models.fast,
                        prompts::AGE_BAND,
                        &input,
                        &[],
                        &mut cost,
                    )
                    .await
                    .ok()
                    .map(|reply| reply.age_band)
                    .filter(|band| AgeBand::from_str_id(band).is_some());
                }
                state.age_band = Some(age_band.unwrap_or_else(|| "7-9".to_owned()));
                state.dropped = ACTIVITY_KINDS
                    .into_iter()
                    .filter(|kind| brief.activities.contains(kind))
                    .filter(|kind| {
                        state.questions.iter().filter(|q| q.fits(*kind)).count()
                            < min_questions_for(*kind)
                    })
                    .collect();
                state.step = 5;
            }
            // 5. Build the JIG
            _ => {
                let mut brief = brief.clone();
                brief.age_band = state.age_band.clone();
                let (picked, description) =
                    pick_theme(&models.fast, &brief, &names, true, &mut cost).await;
                let theme = brief.theme.unwrap_or(picked);
                brief.theme = Some(theme);
                let sources = db::ai_creator::get_sources(db, user_id, &job.source_ids).await?;
                let mut bank = QuestionBank {
                    questions: state.questions.clone(),
                    sources: summaries(&sources),
                    brief: brief.clone(),
                };
                bank.compute_fits();

                let kept: Vec<ModuleKind> = ACTIVITY_KINDS
                    .into_iter()
                    .filter(|kind| brief.activities.contains(kind) && !state.dropped.contains(kind))
                    .collect();
                let mode = bodies::word_puzzles_mode_for(brief.age_band.as_deref());
                let name = jig_name(&brief);
                let mut modules: Vec<ModuleBody> = vec![bodies::cover_body(theme, &name)];
                for kind in &kept {
                    let fitting = bank.fitting_count(*kind);
                    let per_play =
                        bodies::build_per_play(*kind, bank.questions.len(), kept.len(), fitting);
                    if let Some(body) = bodies::new_activity_body(*kind, &bank, theme, per_play, mode)
                    {
                        modules.push(body);
                    }
                }
                let description = description.unwrap_or_else(|| {
                    format!(
                        "A review of {}: {} questions shared out across {} game activities. Every play deals the questions out again.",
                        brief.topic_text(),
                        bank.questions.len(),
                        kept.len()
                    )
                });
                db::jig::assess_review::finalize_build(
                    db,
                    job.jig_id,
                    &bank,
                    &AssessReviewSettings {
                        reshuffle_every_play: true,
                        topic: brief.topic_text(),
                    },
                    &modules,
                    db::jig::assess_review::BuildFields {
                        theme,
                        description,
                        other_keywords: format!("{}, Assess & Review", brief.topic_text()),
                        direction: if brief.language == "he" {
                            TextDirection::RightToLeft
                        } else {
                            TextDirection::LeftToRight
                        },
                    },
                )
                .await?;
                state.activities = kept.len() as u32;
                state.done = true;
            }
        }
        Ok::<(), StepError>(())
    }
    .await;
    state.cost_micro_usd += cost;
    result
}

// ---------------------------------------------------------------------------------------------
// Regenerate and shorten (AR7)
// ---------------------------------------------------------------------------------------------

/// The draft's bank of an Assess & Review JIG the user may edit
async fn owned_bank(db: &PgPool, user_id: UserId, jig_id: JigId) -> Result<QuestionBank, Error> {
    db::jig::authz(db, user_id, Some(jig_id)).await?;
    let mut conn = db.acquire().await?;
    let row = db::jig::assess_review::get(&mut conn, jig_id, DraftOrLive::Draft)
        .await?
        .ok_or(Error::NotFound)?;
    if row.settings.is_none() {
        return Err(Error::NotFound);
    }
    row.bank.ok_or(Error::NotFound)
}

#[derive(Deserialize)]
struct RewrittenQuestion {
    id: QuestionId,
    #[serde(default)]
    question: String,
    #[serde(default)]
    answer: String,
    #[serde(default)]
    source_ref: Option<String>,
}

#[derive(Deserialize)]
struct RewriteReply {
    #[serde(default)]
    questions: Vec<RewrittenQuestion>,
}

/// Rewrite one question, or all, with the AI. Nothing is saved.
pub async fn regenerate<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    jig_id: JigId,
    question_id: Option<QuestionId>,
) -> Result<ProposedBank, Error> {
    let bank = owned_bank(db, user_id, jig_id).await?;
    if let Some(id) = question_id {
        if !bank.questions.iter().any(|q| q.id == id) {
            return Err(Error::NotFound);
        }
    }
    let brief = &bank.brief;
    let sources = db::ai_creator::get_sources(db, user_id, &brief.source_ids).await?;
    let sources_expired = !brief.source_ids.is_empty() && sources.is_empty();
    let age_ranges = db::ai_creator::age_ranges(db).await?;
    let names = age_names(brief, &age_ranges);
    let replace: Vec<&Question> = bank
        .questions
        .iter()
        .filter(|q| question_id.is_none_or(|id| q.id == id))
        .collect();
    let others: Vec<&Question> = bank
        .questions
        .iter()
        .filter(|q| question_id.is_some_and(|id| q.id != id))
        .collect();
    let input = json!({
        "topic": brief.topic_text(),
        "age_ranges": names,
        "difficulty": brief.difficulty.unwrap_or(Difficulty::Medium),
        "language": if brief.language == "he" { "Hebrew" } else { "English" },
        "replace": replace
            .iter()
            .map(|q| json!({ "id": q.id, "question": q.question, "answer": q.answer }))
            .collect::<Vec<_>>(),
        "others": others
            .iter()
            .map(|q| json!({ "question": q.question, "answer": q.answer }))
            .collect::<Vec<_>>(),
        "one_word_answers": brief.activities.contains(&ModuleKind::WordPuzzles),
        "general_knowledge": brief.allow_general_knowledge || sources.is_empty(),
        "material": material(&sources, &[]),
    });
    let mut cost = 0;
    let reply: RewriteReply =
        call_json(&models.writer, prompts::REGENERATE, &input, &[], &mut cost).await?;
    let mut proposed = bank.clone();
    let mut answers: HashSet<String> = others.iter().map(|q| q.answer.to_lowercase()).collect();
    let mut changed = Vec::new();
    for rewritten in reply.questions {
        let Some(question) = proposed
            .questions
            .iter_mut()
            .find(|q| q.id == rewritten.id && replace.iter().any(|r| r.id == q.id))
        else {
            continue;
        };
        let (Some(text), Some(answer)) = (
            valid_text(&rewritten.question, MAX_QUESTION_CHARS),
            valid_text(&rewritten.answer, MAX_ANSWER_CHARS),
        ) else {
            continue;
        };
        if !answers.insert(answer.to_lowercase()) || changed.contains(&question.id) {
            continue;
        }
        question.question = text;
        question.answer = answer;
        question.source_ref = if sources.is_empty() {
            None
        } else {
            clean_source_ref(rewritten.source_ref)
        };
        changed.push(question.id);
    }
    proposed.compute_fits();
    Ok(ProposedBank {
        proposed_bank: proposed,
        changed,
        sources_expired,
    })
}

/// Propose one-word answers for the questions that don't fit Word Puzzles. Nothing is saved.
pub async fn shorten<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    jig_id: JigId,
) -> Result<ProposedBank, Error> {
    let mut bank = owned_bank(db, user_id, jig_id).await?;
    bank.compute_fits();
    let language = bank.word_language();
    let long: Vec<&Question> = bank
        .questions
        .iter()
        .filter(|q| !q.fits(ModuleKind::WordPuzzles))
        .collect();
    if long.is_empty() {
        return Ok(ProposedBank {
            proposed_bank: bank,
            changed: Vec::new(),
            sources_expired: false,
        });
    }
    let input = json!({
        "language": if language == WordLanguage::Hebrew { "Hebrew" } else { "English" },
        "questions": long
            .iter()
            .map(|q| json!({ "id": q.id, "question": q.question, "answer": q.answer }))
            .collect::<Vec<_>>(),
    });
    let mut cost = 0;
    let reply: RewriteReply =
        call_json(&models.fast, prompts::SHORTEN, &input, &[], &mut cost).await?;
    let long_ids: Vec<QuestionId> = long.iter().map(|q| q.id).collect();
    let mut proposed = bank.clone();
    let mut answers: HashSet<String> = proposed
        .questions
        .iter()
        .map(|q| q.answer.to_lowercase())
        .collect();
    let mut changed = Vec::new();
    for short in reply.questions {
        if !long_ids.contains(&short.id) || changed.contains(&short.id) {
            continue;
        }
        let Some(answer) = valid_text(&short.answer, MAX_ANSWER_CHARS) else {
            continue;
        };
        if validate_word_with_limits(&answer, language, SUGGESTION_LENGTH_LIMITS).is_err()
            || !answers.insert(answer.to_lowercase())
        {
            continue;
        }
        if let Some(question) = proposed.questions.iter_mut().find(|q| q.id == short.id) {
            question.answer = answer;
            if let Some(text) = valid_text(&short.question, MAX_QUESTION_CHARS) {
                question.question = text;
            }
            changed.push(short.id);
        }
    }
    proposed.compute_fits();
    Ok(ProposedBank {
        proposed_bank: proposed,
        changed,
        sources_expired: false,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn complete_brief() -> AssessReviewBrief {
        AssessReviewBrief {
            jig_type: Some(JIG_TYPE_ASSESS_REVIEW.into()),
            topic: Some("Hanukkah".into()),
            age_ranges: vec![AgeRangeId(Uuid::from_u128(1))],
            question_count: Some(20),
            activities: vec![ModuleKind::CardQuiz],
            sources_done: true,
            ..Default::default()
        }
    }

    #[test]
    fn steps_follow_the_brief() {
        let mut brief = AssessReviewBrief::default();
        assert_eq!(next_step(&brief), ChatStep::Type);
        brief.jig_type = Some(JIG_TYPE_ASSESS_REVIEW.into());
        assert_eq!(next_step(&brief), ChatStep::Start);
        brief.topic = Some("Purim".into());
        assert_eq!(next_step(&brief), ChatStep::Start);
        brief.age_ranges = vec![AgeRangeId(Uuid::from_u128(1))];
        assert_eq!(next_step(&brief), ChatStep::Sources);
        brief.sources_done = true;
        assert_eq!(next_step(&brief), ChatStep::Count);
        brief.question_count = Some(30);
        assert_eq!(next_step(&brief), ChatStep::Activities);
        brief.source_ids = vec![Uuid::from_u128(9)];
        brief.source_capacity = Some(12);
        assert_eq!(next_step(&brief), ChatStep::ShortLesson);
        brief.allow_general_knowledge = true;
        assert_eq!(next_step(&brief), ChatStep::Activities);
        brief.activities = vec![ModuleKind::Matching];
        assert_eq!(next_step(&brief), ChatStep::Ready);
    }

    #[test]
    fn sanitizes_the_brief() {
        let mut brief = complete_brief();
        brief.jig_type = Some("other".into());
        brief.question_count = Some(200);
        brief.activities = vec![
            ModuleKind::DragDrop,
            ModuleKind::CardQuiz,
            ModuleKind::CardQuiz,
            ModuleKind::WordPuzzles,
        ];
        brief.language = "fr".into();
        brief.age_ranges.push(AgeRangeId(Uuid::from_u128(77)));
        let brief = sanitize_brief(brief, &[Uuid::from_u128(1)], RemoteTarget::Release);
        assert_eq!(brief.jig_type, None);
        assert_eq!(brief.question_count, Some(50));
        // no Drag & Drop ever; no Word Puzzles where it isn't enabled
        assert_eq!(brief.activities, vec![ModuleKind::CardQuiz]);
        assert_eq!(brief.language, "en");
        assert_eq!(brief.age_ranges.len(), 1);
    }

    #[test]
    fn updates_are_validated() {
        let mut brief = complete_brief();
        brief.theme = Some(ThemeId::Purim);
        apply_updates(
            &mut brief,
            &json!({
                "topic": "  Shabbat   candles ",
                "question_count": 3,
                "activities": ["Matching", "DragDrop", "Nope"],
                "language": "he",
                "difficulty": "Hard",
                "age_range_ids": ["00000000-0000-0000-0000-000000000063"],
            }),
            &[Uuid::from_u128(1)],
            RemoteTarget::Local,
        );
        assert_eq!(brief.topic.as_deref(), Some("Shabbat candles"));
        assert_eq!(brief.theme, None, "a new topic clears the theme");
        assert_eq!(brief.question_count, Some(5));
        assert_eq!(brief.activities, vec![ModuleKind::Matching]);
        assert_eq!(brief.language, "he");
        assert_eq!(brief.difficulty, Some(Difficulty::Hard));
        assert_eq!(brief.age_ranges, vec![AgeRangeId(Uuid::from_u128(1))]);
    }

    #[tokio::test]
    // the fakes implement an async trait without awaiting anything
    #[allow(clippy::unused_async_trait_impl)]
    async fn retries_an_unusable_reply_once() {
        struct Garbage(std::sync::atomic::AtomicUsize);
        impl ChatModel for Garbage {
            fn model(&self) -> &'static str {
                "claude-haiku-5-5"
            }
            async fn send(&self, _: &ModelRequest) -> Result<ModelResponse, ChatError> {
                let n = self.0.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                let text = if n == 0 { "sorry" } else { r#"{"count": 7}"# };
                Ok(ModelResponse {
                    content: json!([{ "type": "text", "text": text }]),
                    stop_reason: "end_turn".into(),
                    input_tokens: 1,
                    output_tokens: 1,
                })
            }
        }
        struct Refuses;
        impl ChatModel for Refuses {
            fn model(&self) -> &'static str {
                "claude-haiku-5-5"
            }
            async fn send(&self, _: &ModelRequest) -> Result<ModelResponse, ChatError> {
                Ok(ModelResponse {
                    content: json!([{ "type": "text", "text": r#"{"count": 7}"# }]),
                    stop_reason: "refusal".into(),
                    input_tokens: 1,
                    output_tokens: 1,
                })
            }
        }
        let model = Garbage(Default::default());
        let mut cost = 0;
        let reply: EstimateReply = call_json(&model, prompts::ESTIMATE, &json!({}), &[], &mut cost)
            .await
            .unwrap();
        assert_eq!(reply.count, 7);
        let err =
            call_json::<_, EstimateReply>(&Refuses, prompts::ESTIMATE, &json!({}), &[], &mut cost)
                .await
                .unwrap_err();
        assert_eq!(err, CallError::Invalid);
    }
}
