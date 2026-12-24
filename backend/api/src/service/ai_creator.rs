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
//! - A build with `review` stops after the check, with the bank saved on the JIG's draft. The
//!   teacher edits it with the question bank endpoints, then [`approve`]s it.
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
            AiCreatorJobId, BuildError, BuildRequest, BuildResponse, BuildStatus, ChatMessage,
            ChatRequest, ChatResponse, ChatStep, LatestQuestion, ProposedBank, MAX_BRIEF_PDF_BYTES,
            MAX_CHAT_MESSAGES, MAX_CHAT_MESSAGE_CHARS, MAX_SOURCES,
        },
        asset::DraftOrLive,
        jig::{
            assess_review::{
                bodies, compute_fits, min_questions_for, themes, AssessReviewBrief,
                AssessReviewSettings, Difficulty, Question, QuestionBank, QuestionId,
                QuestionInput, SourceKind, SourceSummary, ACTIVITY_KINDS, JIG_TYPE_ASSESS_REVIEW,
                MAX_ANSWER_CHARS, MAX_QUESTION_CHARS, MAX_QUESTION_COUNT, MIN_QUESTION_COUNT,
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
    db::{self, jig::assess_review::StartBuild},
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
/// Questions rewritten per call by "Regenerate all"; the calls run at once
const REGENERATE_CHUNK: usize = 10;
/// `advance` calls that reach the model before a job stops for good (`gave_up`)
pub const MAX_MODEL_CALLS: u32 = 40;
/// A PDF with more pages than this is sent as text only
const MAX_DOCUMENT_PAGES: i32 = 100;
/// Most characters of material sent in one call
const MAX_MATERIAL_CHARS: usize = 60_000;
/// Most characters of a topic
const MAX_TOPIC_CHARS: usize = 200;

/// Whether AI calls are scripted (`AI_CREATOR_MOCK=1`). Local only: on sandbox or release the
/// variable is ignored, so a stray setting can't serve scripted questions as if they were real.
#[must_use]
pub fn is_mock(settings: &ji_core::settings::RuntimeSettings) -> bool {
    settings.is_local() && std::env::var("AI_CREATOR_MOCK").is_ok_and(|v| v.trim() == "1")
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
        if is_mock(settings) {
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

/// Whether the §6.5 estimate runs for this brief
const fn estimate_runs(brief: &AssessReviewBrief) -> bool {
    brief.question_count.is_some()
        && !brief.source_ids.is_empty()
        && !brief.allow_general_knowledge
        && brief.source_capacity.is_none()
}

/// Whether a chat turn reaches the model (and so counts against the rate limit): typed text,
/// the §6.5 estimate, or the theme pick on `Ready`. `brief` is the sanitized brief and
/// `user_text` the trimmed text.
#[must_use]
pub fn turn_needs_model(brief: &AssessReviewBrief, typed: bool, user_text: &str) -> bool {
    (typed && !user_text.is_empty())
        || estimate_runs(brief)
        || (next_step(brief) == ChatStep::Ready && brief.theme.is_none())
}

/// One chat turn (§6.2). `allow_model` is called once, before anything else, when the turn
/// will reach the model ([`turn_needs_model`]); the handler checks its rate limit there.
pub async fn chat<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    remote_target: RemoteTarget,
    req: ChatRequest,
    allow_model: impl FnOnce() -> Result<(), Error>,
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
    if turn_needs_model(&brief, req.typed, &user_text) {
        allow_model()?;
    }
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
    if estimate_runs(&brief) {
        let (sources, documents, as_documents) =
            sources_for_prompt(db, user_id, &brief.source_ids, false, false).await?;
        if !sources.is_empty() {
            let input = json!({ "material": material(&sources, &as_documents) });
            match call_json::<_, EstimateReply>(
                &models.fast,
                prompts::ESTIMATE,
                &input,
                &documents,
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
    /// `advance` calls that reached the model (see [`MAX_MODEL_CALLS`])
    pub model_calls: u32,
    /// Stop after step 3 until the teacher approves the questions
    pub review: bool,
    /// The teacher approved the questions
    pub approved: bool,
}

impl JobState {
    /// The questions are ready and the teacher hasn't approved them yet
    const fn awaiting_review(&self) -> bool {
        self.review && !self.approved && !self.done && self.step == 4
    }
}

/// The display name of a built JIG
#[must_use]
pub fn jig_name(brief: &AssessReviewBrief) -> String {
    format!("{} — Assess & Review", brief.topic_text())
}

/// Create a job from a complete brief, in the request's JIG or a new one.
pub async fn build(
    db: &PgPool,
    user_id: UserId,
    remote_target: RemoteTarget,
    req: BuildRequest,
) -> Result<BuildResponse, Error> {
    let BuildRequest {
        brief,
        jig_id,
        review,
    } = req;
    let age_ranges = db::ai_creator::age_ranges(db).await?;
    let age_ids: Vec<Uuid> = age_ranges.iter().map(|(id, _)| *id).collect();
    let mut brief = sanitize_brief(brief, &age_ids, remote_target);
    if brief.jig_type.as_deref() != Some(JIG_TYPE_ASSESS_REVIEW) || !brief.missing().is_empty() {
        return Err(Error::BadRequest("The brief isn't complete".into()));
    }
    db::jig::authz(db, user_id, jig_id).await?;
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

    if let Some(jig_id) = jig_id {
        let job_id = start_job(db, user_id, jig_id, &brief, review).await?;
        return Ok(BuildResponse { jig_id, job_id });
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

    match start_job(db, user_id, jig_id, &brief, review).await {
        Ok(job_id) => Ok(BuildResponse { jig_id, job_id }),
        Err(err) => {
            // don't leave a half-made JIG using up a free JIG slot
            match db::jig::delete(db, jig_id).await {
                Ok(()) => {}
                Err(crate::error::Delete::InternalServerError(e)) => log::error!(
                    "AI Creator: couldn't delete JIG {} after a failed build: {e:?}",
                    jig_id.0
                ),
                Err(_) => log::error!(
                    "AI Creator: couldn't delete JIG {} after a failed build",
                    jig_id.0
                ),
            }
            Err(err)
        }
    }
}

/// Mark an empty JIG as Assess & Review and create its job
async fn start_job(
    db: &PgPool,
    user_id: UserId,
    jig_id: JigId,
    brief: &AssessReviewBrief,
    review: bool,
) -> Result<AiCreatorJobId, Error> {
    let state = JobState {
        step: 1,
        review,
        ..Default::default()
    };
    match db::jig::assess_review::start_build(
        db,
        user_id,
        jig_id,
        &jig_name(brief),
        brief,
        &serde_json::to_value(&state)?,
    )
    .await?
    {
        StartBuild::Started(job_id) => Ok(job_id),
        StartBuild::NotFound => Err(Error::NotFound),
        StartBuild::InUse => Err(Error::Conflict(
            "This JIG already has modules or a build".into(),
        )),
    }
}

/// The teacher approves the saved bank: the build goes on from it.
pub async fn approve(
    db: &PgPool,
    user_id: UserId,
    job_id: AiCreatorJobId,
) -> Result<BuildStatus, Error> {
    let (job, mut state, lease) = claim_stopped(db, user_id, job_id).await?;
    if !state.awaiting_review() {
        return Err(Error::Conflict(
            "This build isn't waiting for approval".into(),
        ));
    }
    let mut conn = db.acquire().await?;
    let bank = db::jig::assess_review::get(&mut conn, job.jig_id, DraftOrLive::Draft)
        .await?
        .and_then(|row| row.bank)
        .ok_or(Error::NotFound)?;
    drop(conn);
    if !job
        .brief
        .activities
        .iter()
        .any(|kind| bank.fitting_count(*kind) >= min_questions_for(*kind))
    {
        return Err(Error::BadRequest(
            "There are too few questions for these activities".into(),
        ));
    }
    state.questions = bank.questions;
    state.approved = true;
    db::ai_creator::save_job(db, job.id, &serde_json::to_value(&state)?).await?;
    lease.disarm();
    Ok(status(job.jig_id, &job.brief, &state))
}

/// Give up an unfinished build; its JIG is an ordinary empty JIG again.
pub async fn cancel(db: &PgPool, user_id: UserId, job_id: AiCreatorJobId) -> Result<(), Error> {
    let (job, _, lease) = claim_stopped(db, user_id, job_id).await?;
    db::jig::assess_review::cancel_build(db, job.jig_id, job.id).await?;
    lease.disarm();
    Ok(())
}

/// Take the lease of an unfinished job that isn't working right now
async fn claim_stopped(
    db: &PgPool,
    user_id: UserId,
    job_id: AiCreatorJobId,
) -> Result<(db::ai_creator::JobRow, JobState, LeaseGuard), Error> {
    let Some((job, lease_until)) = db::ai_creator::claim_job(db, user_id, job_id).await? else {
        db::ai_creator::get_job(db, user_id, job_id)
            .await?
            .ok_or(Error::NotFound)?;
        return Err(Error::Conflict("This build is working right now".into()));
    };
    let lease = LeaseGuard::new(db, job.id, lease_until);
    let state = read_state(&job.state);
    if state.done {
        return Err(Error::Conflict("This build is finished".into()));
    }
    Ok((job, state, lease))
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
        awaiting_review: state.awaiting_review(),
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
    GaveUp,
    Internal(anyhow::Error),
}

impl StepError {
    const fn code(&self) -> &'static str {
        match self {
            Self::Call(CallError::Upstream) => "upstream",
            Self::Call(CallError::Invalid) => "invalid_reply",
            Self::NoQuestions => "no_questions",
            Self::GaveUp => "gave_up",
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
    let Some((job, lease_until)) = db::ai_creator::claim_job(db, user_id, job_id).await? else {
        // missing, or another request holds the lease: report where it is
        return get_status(db, user_id, job_id).await;
    };
    let lease = LeaseGuard::new(db, job.id, lease_until);
    let mut state = read_state(&job.state);
    if !state.done && !state.awaiting_review() {
        state.error = None;
        let result = if state.model_calls >= MAX_MODEL_CALLS {
            // stopped for good: only "Start again" is left
            Err(StepError::GaveUp)
        } else {
            run_step(db, models, user_id, &job, &mut state).await
        };
        if let Err(err) = result {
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
    lease.disarm();
    Ok(status(job.jig_id, &job.brief, &state))
}

/// Releases a claimed job's lease when `advance` ends without saving: an error, or the client
/// disconnecting mid-step (actix then drops the handler's future), which would otherwise keep
/// the job busy until the lease runs out. Disarmed once the job is saved (which releases it).
/// Releases only its own lease (by its end), never a newer holder's.
struct LeaseGuard {
    db: Option<PgPool>,
    id: AiCreatorJobId,
    lease_until: chrono::DateTime<chrono::Utc>,
}

impl LeaseGuard {
    fn new(db: &PgPool, id: AiCreatorJobId, lease_until: chrono::DateTime<chrono::Utc>) -> Self {
        Self {
            db: Some(db.clone()),
            id,
            lease_until,
        }
    }

    fn disarm(mut self) {
        self.db = None;
    }
}

impl Drop for LeaseGuard {
    fn drop(&mut self) {
        let Some(db) = self.db.take() else {
            return;
        };
        let (id, lease_until) = (self.id, self.lease_until);
        // one statement, not background work; a drop outside a runtime leaves the lease to
        // expire
        if let Ok(runtime) = tokio::runtime::Handle::try_current() {
            runtime.spawn(async move {
                if let Err(err) = db::ai_creator::release_job(&db, id, lease_until).await {
                    log::warn!("AI Creator: couldn't release a dropped job's lease: {err:?}");
                }
            });
        }
    }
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

/// Whether a text is mostly Hebrew letters. lopdf reads Hebrew PDFs in visual order (letters
/// and words reversed), so their extracted text can't be used: the PDF itself is sent instead.
fn mostly_hebrew(text: &str) -> bool {
    let (hebrew, letters) =
        text.chars()
            .filter(|c| c.is_alphabetic())
            .fold((0usize, 0usize), |(h, l), c| {
                (
                    h + usize::from(('\u{05d0}'..='\u{05ea}').contains(&c)),
                    l + 1,
                )
            });
    letters > 0 && hebrew * 10 >= letters * 3
}

/// The sources for a prompt, the PDF document blocks to send with it, and the ids of the
/// sources sent as documents (whose text is then left out). PDFs go as documents when
/// `all_pdfs` (the first batch), and always when their text is mostly Hebrew.
///
/// The mostly-Hebrew PDFs go with every call, so they come first and, when `shared` (another
/// call with the same prompt and documents comes before or after this one), the last of them is
/// marked for prompt caching: see [`cache_breakpoint`].
async fn sources_for_prompt(
    db: &PgPool,
    user_id: UserId,
    ids: &[Uuid],
    all_pdfs: bool,
    shared: bool,
) -> sqlx::Result<(Vec<db::ai_creator::StoredSource>, Vec<Value>, Vec<Uuid>)> {
    let sources = db::ai_creator::get_sources(db, user_id, ids, false).await?;
    let resent: HashSet<Uuid> = sources
        .iter()
        .filter(|s| s.kind == "pdf" && mostly_hebrew(&s.text))
        .map(|s| s.id)
        .collect();
    let wanted: Vec<Uuid> = sources
        .iter()
        .filter(|s| s.kind == "pdf" && (all_pdfs || resent.contains(&s.id)))
        .map(|s| s.id)
        .collect();
    if wanted.is_empty() {
        return Ok((sources, Vec::new(), Vec::new()));
    }
    let mut pdfs: Vec<db::ai_creator::StoredSource> =
        db::ai_creator::get_sources(db, user_id, &wanted, true).await?;
    // the PDFs that go with every call first (a stable sort: otherwise in the sources' order)
    pdfs.sort_by_key(|s| !resent.contains(&s.id));
    let (mut blocks, as_documents) = document_blocks(&pdfs);
    let sent_again: Vec<bool> = as_documents.iter().map(|id| resent.contains(id)).collect();
    if let Some(i) = cache_breakpoint(&sent_again, shared) {
        blocks[i]["cache_control"] = json!({ "type": "ephemeral" });
    }
    Ok((sources, blocks, as_documents))
}

/// Which document block to mark for prompt caching (`cache_control`), given whether each block,
/// in order, is sent again by every call (a mostly-Hebrew PDF) and whether another call with
/// the same prompt and documents comes before or after this one (`shared`): the last of the
/// leading sent-again blocks, so a later call that sends only those reads them from the cache.
/// `None` when no block is sent again, or for a one-off call (a cache write costs 25% more
/// than plain input).
fn cache_breakpoint(sent_again: &[bool], shared: bool) -> Option<usize> {
    if !shared {
        return None;
    }
    sent_again
        .iter()
        .take_while(|again| **again)
        .count()
        .checked_sub(1)
}

/// The PDF document blocks for these sources (PDFs of at most 100 pages)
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
    // every step but reading the sources asks the model (step 4 only without an age band)
    if state.step >= 2 && !(state.step == 4 && brief.age_band.is_some()) {
        state.model_calls += 1;
    }

    let result = async {
        match state.step {
            // 1. Read the sources
            1 => {
                let sources =
                    db::ai_creator::get_sources(db, user_id, &job.source_ids, false).await?;
                let pages: i32 = sources.iter().filter_map(|s| s.pages).sum();
                state.pages = (pages > 0).then_some(pages as u32);
                state.step = 2;
            }
            // 2. Write the bank, one batch at a time
            2 => {
                let first_batch = state.questions.is_empty();
                let want = (target.saturating_sub(state.questions.len())).min(BATCH);
                // another batch comes before or after this one
                let shared = !first_batch || target > state.questions.len() + want;
                // PDFs go as documents in the first batch only
                let (sources, documents, as_documents) =
                    sources_for_prompt(db, user_id, &job.source_ids, first_batch, shared).await?;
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
                        audio: None,
                    });
                    added += 1;
                }
                if added == 0 {
                    state.empty_batches += 1;
                } else {
                    state.empty_batches = 0;
                }
                if state.empty_batches >= 2 {
                    // the model has run dry: check what there is, if it's enough
                    state.empty_batches = 0;
                    if state.questions.len() < usize::from(MIN_QUESTION_COUNT) {
                        return Err(StepError::NoQuestions);
                    }
                    log::warn!(
                        "AI Creator: ran dry at {} of {target} questions",
                        state.questions.len()
                    );
                    state.step = 3;
                } else if state.questions.len() >= target {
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
                    match call_json(&models.fast, prompts::CHECK, &input, &[], &mut cost).await {
                        Ok(reply) => reply,
                        // an unusable check keeps the bank as written
                        Err(CallError::Invalid) => {
                            log::warn!("AI Creator: unusable check reply; keeping the bank");
                            CheckReply {
                                questions: Vec::new(),
                            }
                        }
                        Err(err) => return Err(err.into()),
                    };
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
                if state.review {
                    let sources =
                        db::ai_creator::get_sources(db, user_id, &job.source_ids, false).await?;
                    let mut bank = QuestionBank {
                        questions: state.questions.clone(),
                        sources: summaries(&sources),
                        brief: brief.clone(),
                    };
                    bank.compute_fits();
                    db::jig::assess_review::save_built_bank(db, job.jig_id, &bank).await?;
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
                let sources =
                    db::ai_creator::get_sources(db, user_id, &job.source_ids, false).await?;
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
                let mut modules: Vec<ModuleBody> =
                    vec![bodies::cover_body(theme, &brief.topic_text())];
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

/// The most characters read from a question or an answer the teacher has now. More than a bank may
/// save, so one that's too long for the cards can still be rewritten or shortened.
const MAX_CURRENT_CHARS: usize = 300;

/// The draft's bank of an Assess & Review JIG the user may edit
async fn owned_bank(
    db: &PgPool,
    user_id: UserId,
    jig_id: JigId,
    current: Option<Vec<QuestionInput>>,
) -> Result<QuestionBank, Error> {
    db::jig::authz(db, user_id, Some(jig_id)).await?;
    let mut conn = db.acquire().await?;
    let row = db::jig::assess_review::get(&mut conn, jig_id, DraftOrLive::Draft)
        .await?
        .ok_or(Error::NotFound)?;
    if row.settings.is_none() {
        return Err(Error::NotFound);
    }
    let mut bank = row.bank.ok_or(Error::NotFound)?;
    // the teacher's unsaved edits: proposals are made for the bank they see
    if let Some(current) = current {
        bank.questions = current
            .into_iter()
            .filter_map(|q| {
                Some(Question {
                    id: q.id,
                    question: valid_text(&q.question, MAX_CURRENT_CHARS)?,
                    answer: valid_text(&q.answer, MAX_CURRENT_CHARS)?,
                    fits: Vec::new(),
                    source_ref: clean_source_ref(q.source_ref),
                    audio: q.audio,
                })
            })
            .take(shared::domain::jig::assess_review::MAX_BANK_QUESTIONS)
            .collect();
        bank.compute_fits();
    }
    Ok(bank)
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
    current: Option<Vec<QuestionInput>>,
) -> Result<ProposedBank, Error> {
    let bank = owned_bank(db, user_id, jig_id, current).await?;
    if let Some(id) = question_id {
        if !bank.questions.iter().any(|q| q.id == id) {
            return Err(Error::NotFound);
        }
    }
    let brief = &bank.brief;
    let replace: Vec<&Question> = bank
        .questions
        .iter()
        .filter(|q| question_id.is_none_or(|id| q.id == id))
        .collect();
    let (sources, documents, as_documents) = sources_for_prompt(
        db,
        user_id,
        &brief.source_ids,
        false,
        replace.len() > REGENERATE_CHUNK,
    )
    .await?;
    let sources_expired = !brief.source_ids.is_empty() && sources.is_empty();
    let age_ranges = db::ai_creator::age_ranges(db).await?;
    let names = age_names(brief, &age_ranges);
    let others: Vec<&Question> = bank
        .questions
        .iter()
        .filter(|q| question_id.is_some_and(|id| q.id != id))
        .collect();
    let others_json: Vec<Value> = others
        .iter()
        .map(|q| json!({ "question": q.question, "answer": q.answer }))
        .collect();
    let material = material(&sources, &as_documents);
    let documents = &documents;
    // "Regenerate all": chunks written at once
    let calls: Vec<_> = replace
        .chunks(REGENERATE_CHUNK)
        .map(|chunk| {
            let input = json!({
                "topic": brief.topic_text(),
                "age_ranges": names,
                "difficulty": brief.difficulty.unwrap_or(Difficulty::Medium),
                "language": if brief.language == "he" { "Hebrew" } else { "English" },
                "replace": chunk
                    .iter()
                    .map(|q| json!({ "id": q.id, "question": q.question, "answer": q.answer }))
                    .collect::<Vec<_>>(),
                "others": others_json,
                "one_word_answers": brief.activities.contains(&ModuleKind::WordPuzzles),
                "general_knowledge": brief.allow_general_knowledge || sources.is_empty(),
                "material": material,
            });
            async move {
                let mut cost = 0;
                let reply = call_json::<_, RewriteReply>(
                    &models.writer,
                    prompts::REGENERATE,
                    &input,
                    documents,
                    &mut cost,
                )
                .await;
                (reply, cost)
            }
        })
        .collect();
    let results = first_alone(calls, !documents.is_empty()).await;
    let cost: i64 = results.iter().map(|(_, cost)| cost).sum();
    if cost > 0 {
        log::info!("AI Creator regenerate cost {cost} µ$");
    }
    let rewritten = merge_replies(results)?;

    let replace_ids: Vec<QuestionId> = replace.iter().map(|q| q.id).collect();
    let candidates = valid_rewrites(rewritten, &replace_ids, !sources.is_empty());
    let accepted = unique_rewrites(&bank.questions, candidates);

    let mut proposed = bank.clone();
    let mut changed = Vec::new();
    for question in &mut proposed.questions {
        if let Some((id, text, answer, source_ref)) =
            accepted.iter().find(|(id, ..)| *id == question.id)
        {
            question.question.clone_from(text);
            question.answer.clone_from(answer);
            question.source_ref.clone_from(source_ref);
            changed.push(*id);
        }
    }
    proposed.compute_fits();
    Ok(ProposedBank {
        proposed_bank: proposed,
        changed,
        sources_expired,
    })
}

/// Run the calls at once; with `first_alone` (they send documents), the first one alone
/// first, so it writes the documents to the prompt cache and the rest read them from it.
async fn first_alone<F: std::future::Future>(calls: Vec<F>, first_alone: bool) -> Vec<F::Output> {
    if !first_alone {
        return futures::future::join_all(calls).await;
    }
    let mut calls = calls.into_iter();
    let mut results = Vec::new();
    if let Some(first) = calls.next() {
        results.push(first.await);
    }
    results.extend(futures::future::join_all(calls).await);
    results
}

/// The questions of every usable reply. An upstream failure fails it all; unusable replies
/// are skipped as long as one reply could be used.
fn merge_replies(
    results: Vec<(Result<RewriteReply, CallError>, i64)>,
) -> Result<Vec<RewrittenQuestion>, CallError> {
    let mut rewritten = Vec::new();
    let mut any_ok = false;
    for (reply, _) in results {
        match reply {
            Ok(reply) => {
                any_ok = true;
                rewritten.extend(reply.questions);
            }
            Err(CallError::Upstream) => return Err(CallError::Upstream),
            Err(CallError::Invalid) => {
                log::warn!("AI Creator: an unusable regenerate reply; skipping its questions");
            }
        }
    }
    if any_ok {
        Ok(rewritten)
    } else {
        Err(CallError::Invalid)
    }
}

/// A rewrite of one question: its id, question, answer and `source_ref`
type Rewrite = (QuestionId, String, String, Option<String>);

/// The first valid rewrite of each question in `replace`
fn valid_rewrites(
    rewritten: Vec<RewrittenQuestion>,
    replace: &[QuestionId],
    has_sources: bool,
) -> Vec<Rewrite> {
    let mut rewrites: Vec<Rewrite> = Vec::new();
    for rewritten in rewritten {
        if !replace.contains(&rewritten.id) || rewrites.iter().any(|(id, ..)| *id == rewritten.id) {
            continue;
        }
        let (Some(text), Some(answer)) = (
            valid_text(&rewritten.question, MAX_QUESTION_CHARS),
            valid_text(&rewritten.answer, MAX_ANSWER_CHARS),
        ) else {
            continue;
        };
        let source_ref = if has_sources {
            clean_source_ref(rewritten.source_ref)
        } else {
            None
        };
        rewrites.push((rewritten.id, text, answer, source_ref));
    }
    rewrites
}

/// Keep the rewrites whose answers stay unique (case-insensitive) in the bank they make:
/// unique among themselves and against every question that isn't rewritten. A dropped rewrite
/// leaves its question's old answer, which may clash with another rewrite, so this repeats
/// until nothing clashes.
fn unique_rewrites(questions: &[Question], mut rewrites: Vec<Rewrite>) -> Vec<Rewrite> {
    loop {
        let mut seen: HashSet<String> = questions
            .iter()
            .filter(|q| !rewrites.iter().any(|(id, ..)| *id == q.id))
            .map(|q| q.answer.to_lowercase())
            .collect();
        let clash = rewrites
            .iter()
            .position(|(_, _, answer, _)| !seen.insert(answer.to_lowercase()));
        match clash {
            Some(at) => {
                rewrites.remove(at);
            }
            None => return rewrites,
        }
    }
}

/// Propose one-word answers for the questions that don't fit Word Puzzles. Nothing is saved.
pub async fn shorten<M: ChatModel>(
    db: &PgPool,
    models: &Models<M>,
    user_id: UserId,
    jig_id: JigId,
    current: Option<Vec<QuestionInput>>,
) -> Result<ProposedBank, Error> {
    let mut bank = owned_bank(db, user_id, jig_id, current).await?;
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
    fn hebrew_text_is_detected() {
        assert!(mostly_hebrew("[Page 1]\nהכונח גח לש תורונה 8 םימי"));
        assert!(!mostly_hebrew("[Page 1]\nChanukah lasts eight days. נר"));
        assert!(!mostly_hebrew(""));
    }

    #[test]
    fn caches_documents_sent_again() {
        // a later batch or a regenerate chunk: only mostly-Hebrew PDFs, the last one marked
        assert_eq!(cache_breakpoint(&[true], true), Some(0));
        assert_eq!(cache_breakpoint(&[true, true], true), Some(1));
        // the first batch: the Hebrew PDFs (first) are the prefix later batches send again
        assert_eq!(cache_breakpoint(&[true, false, false], true), Some(0));
        // nothing sent again (the first batch's other PDFs), or a one-off call
        assert_eq!(cache_breakpoint(&[false, false], true), None);
        assert_eq!(cache_breakpoint(&[], true), None);
        assert_eq!(cache_breakpoint(&[true, true], false), None);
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

    #[test]
    fn turns_that_reach_the_model() {
        let mut brief = complete_brief();
        brief.theme = Some(ThemeId::Purim);
        assert!(!turn_needs_model(&brief, false, "Use these"));
        assert!(!turn_needs_model(&brief, true, ""), "typed but empty");
        assert!(turn_needs_model(&brief, true, "make it harder"));
        // the theme pick on Ready
        brief.theme = None;
        assert!(turn_needs_model(&brief, false, ""));
        brief.activities.clear();
        assert!(
            !turn_needs_model(&brief, false, ""),
            "not Ready: no theme pick"
        );
        // the estimate
        brief.source_ids = vec![Uuid::from_u128(9)];
        assert!(turn_needs_model(&brief, false, ""));
        brief.source_capacity = Some(30);
        assert!(!turn_needs_model(&brief, false, ""));
        brief.source_capacity = None;
        brief.allow_general_knowledge = true;
        assert!(!turn_needs_model(&brief, false, ""));
    }

    #[test]
    fn rewrites_keep_answers_unique() {
        let question = |n: u128, answer: &str| Question {
            id: QuestionId(Uuid::from_u128(n)),
            question: format!("Q{n}"),
            answer: answer.into(),
            fits: Vec::new(),
            source_ref: None,
            audio: None,
        };
        let bank = vec![
            question(1, "Esther"),
            question(2, "Haman"),
            question(3, "Mordechai"),
        ];
        let rewrite = |n: u128, answer: &str| {
            (
                QuestionId(Uuid::from_u128(n)),
                format!("New Q{n}"),
                answer.to_owned(),
                None,
            )
        };
        // 1 may take 2's old answer, since 2 is rewritten too
        let kept = unique_rewrites(&bank, vec![rewrite(1, "haman"), rewrite(2, "Purim")]);
        assert_eq!(kept.len(), 2);
        // 1 → "mordechai" clashes with 3, which isn't rewritten
        let kept = unique_rewrites(&bank, vec![rewrite(1, "mordechai"), rewrite(2, "Purim")]);
        assert_eq!(kept, vec![rewrite(2, "Purim")]);
        // 2's rewrite clashes with 1's and is dropped; 2 keeps "Haman", so 1's goes too
        let kept = unique_rewrites(&bank, vec![rewrite(1, "Haman"), rewrite(2, "haman")]);
        assert!(kept.is_empty(), "{kept:?}");
    }

    #[test]
    fn regenerate_chunks_merge() {
        let reply = |n: u128| {
            Ok(RewriteReply {
                questions: vec![RewrittenQuestion {
                    id: QuestionId(Uuid::from_u128(n)),
                    question: "Q".into(),
                    answer: "A".into(),
                    source_ref: None,
                }],
            })
        };
        // an unusable chunk is skipped when another worked
        let merged = merge_replies(vec![(reply(1), 1), (Err(CallError::Invalid), 1)]).unwrap();
        assert_eq!(merged.len(), 1);
        // all unusable: fails
        assert_eq!(
            merge_replies(vec![(Err(CallError::Invalid), 0)]).err(),
            Some(CallError::Invalid)
        );
        // an upstream failure fails it all
        assert_eq!(
            merge_replies(vec![(reply(1), 1), (Err(CallError::Upstream), 0)]).err(),
            Some(CallError::Upstream)
        );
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
