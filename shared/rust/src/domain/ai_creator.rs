//! AI Creator: a chat that collects a brief, then builds an Assess & Review JIG from it.
//!
//! The chat is stateless on the server: the client sends the brief and the history with every
//! turn, and the server picks the next step from the brief alone. The build runs one unit of
//! work per `advance` call (see `AdvancePath`).

use chrono::NaiveDate;
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    api::endpoints::PathPart,
    domain::{
        jig::{
            assess_review::{
                AssessReviewBrief, BriefField, QuestionBank, QuestionId, QuestionInput, SourceKind,
            },
            JigId,
        },
        module::body::ThemeId,
    },
};

wrap_uuid! {
    /// The id of an AI Creator build job.
    pub struct AiCreatorJobId
}

/// Most messages of history a chat turn sends
pub const MAX_CHAT_MESSAGES: usize = 40;
/// Most characters in one chat message
pub const MAX_CHAT_MESSAGE_CHARS: usize = 2_000;
/// Most sources in one brief
pub const MAX_SOURCES: usize = 5;
/// Largest uploaded file, in bytes
pub const MAX_SOURCE_BYTES: usize = 5 * 1024 * 1024;
/// Largest total of PDF bytes in one brief
pub const MAX_BRIEF_PDF_BYTES: usize = 10 * 1024 * 1024;

make_path_parts!(ChatPath => "/v1/ai-creator/chat");

/// Who wrote a chat message.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum ChatRole {
    /// The teacher
    User,
    /// The AI
    Assistant,
}

/// One message of the chat history.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ChatMessage {
    /// Who wrote it
    pub role: ChatRole,
    /// The text
    pub text: String,
}

/// One chat turn.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ChatRequest {
    /// The brief, with any edits from chips, cards and the brief panel already applied
    pub brief: AssessReviewBrief,
    /// The history so far (at most [`MAX_CHAT_MESSAGES`])
    #[serde(default)]
    pub messages: Vec<ChatMessage>,
    /// What the teacher typed or picked
    #[serde(default)]
    pub user_text: String,
    /// The teacher typed `user_text` (otherwise it is a chip, card, widget or brief edit)
    #[serde(default)]
    pub typed: bool,
}

/// The step the chat is at. The frontend shows that step's fixed line and widgets.
#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum ChatStep {
    /// Pick the JIG type (AR0)
    Type,
    /// Topic and age group (AR1)
    Start,
    /// Optional sources (AR2)
    Sources,
    /// Number of questions (AR3)
    Count,
    /// Activities (AR4)
    Activities,
    /// Ready to build (AR5)
    Ready,
    /// The sources support fewer questions than asked for (ARX1)
    ShortLesson,
}

impl ChatStep {
    /// The next step for a brief: the first that applies of: no type → `Type`; no topic or
    /// age group → `Start`; sources not answered → `Sources`; no count → `Count`; the sources
    /// support fewer questions than asked → `ShortLesson`; no activities → `Activities`;
    /// otherwise `Ready` (§6.2).
    #[must_use]
    pub fn for_brief(brief: &AssessReviewBrief) -> Self {
        let has_sources = !brief.source_ids.is_empty();
        if brief.jig_type.is_none() {
            Self::Type
        } else if brief.topic.is_none() || brief.age_ranges.is_empty() {
            Self::Start
        } else if !brief.sources_done {
            Self::Sources
        } else if brief.question_count.is_none() {
            Self::Count
        } else if has_sources
            && !brief.allow_general_knowledge
            && brief
                .source_capacity
                .zip(brief.question_count)
                .map_or(false, |(capacity, count)| capacity < count)
        {
            Self::ShortLesson
        } else if brief.activities.is_empty() {
            Self::Activities
        } else {
            Self::Ready
        }
    }
}

/// The answer to a chat turn.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ChatResponse {
    /// The next step
    pub step: ChatStep,
    /// The AI's own words, replacing the step's fixed line; `None` for the fixed line
    pub assistant_text: Option<String>,
    /// Extra quick replies the AI suggests
    #[serde(default)]
    pub chips: Vec<String>,
    /// The updated brief
    pub brief: AssessReviewBrief,
    /// The required fields still missing
    pub missing: Vec<BriefField>,
    /// Nothing required is missing
    pub ready: bool,
    /// ARX1: how many questions the sources support
    pub recommended_count: Option<u8>,
    /// AR5: the theme the AI will use
    pub theme_preview: Option<ThemeId>,
}

make_path_parts!(SuggestionsPath => "/v1/ai-creator/suggestions");

/// A holiday coming up.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct HolidaySuggestion {
    /// Its name, cleaned for display ("Chanukah")
    pub name: String,
    /// The first day
    pub starts_on: NaiveDate,
    /// The day before, when it starts at sundown
    pub erev_date: NaiveDate,
    /// Days from today to `starts_on`
    pub days_until: i64,
}

/// A weekly Torah portion.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ParshaSuggestion {
    /// Its name ("Vayeshev")
    pub name: String,
    /// The Shabbat it is read on
    pub shabbat_date: NaiveDate,
}

/// AR1 suggestions (diaspora calendar).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SuggestionsResponse {
    /// A holiday starting within 14 days
    pub holiday: Option<HolidaySuggestion>,
    /// This week's parsha
    pub parsha: Option<ParshaSuggestion>,
    /// Next week's parsha
    pub next_parsha: Option<ParshaSuggestion>,
}

make_path_parts!(SourceFilePath => "/v1/ai-creator/source/file");

/// The query of a file upload.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SourceFileQuery {
    /// The file name
    pub name: String,
    /// `pdf` or `text`
    pub kind: String,
}

make_path_parts!(SourceLinkPath => "/v1/ai-creator/source/link");

/// Add a web page as a source.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SourceLinkRequest {
    /// The page's URL (http or https)
    pub url: String,
}

/// A source that was read.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SourceResponse {
    /// Its id, for the brief
    pub source_id: Uuid,
    /// The file name or page title
    pub name: String,
    /// What kind of source it is
    pub kind: SourceKind,
    /// The number of pages, for PDFs
    pub pages: Option<u32>,
    /// Characters of text read
    pub chars: u32,
}

make_path_parts!(BuildPath => "/v1/ai-creator/build");

/// Start building a JIG from a complete brief.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct BuildRequest {
    /// The brief
    pub brief: AssessReviewBrief,
    /// Build in this JIG, which must have no modules yet; `None` creates a new one
    #[serde(default)]
    pub jig_id: Option<JigId>,
    /// Stop once the questions are written and checked, until the teacher approves them
    /// ([`ApprovePath`])
    #[serde(default)]
    pub review: bool,
}

/// A build that started.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct BuildResponse {
    /// The JIG being built (already in My JIGs, as a draft)
    pub jig_id: JigId,
    /// The build job
    pub job_id: AiCreatorJobId,
}

make_path_parts!(AdvancePath => "/v1/ai-creator/build/{}/advance" => AiCreatorJobId);
make_path_parts!(BuildStatusPath => "/v1/ai-creator/build/{}" => AiCreatorJobId);
make_path_parts!(ApprovePath => "/v1/ai-creator/build/{}/approve" => AiCreatorJobId);

/// One of the latest questions written.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct LatestQuestion {
    /// Its number, from 1
    pub n: u32,
    /// The question
    pub question: String,
    /// The answer
    pub answer: String,
}

/// Why a build stopped.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct BuildError {
    /// What went wrong (`upstream`, `invalid_reply`, `no_questions`, `internal`)
    pub code: String,
    /// Questions saved so far
    pub saved_count: u32,
}

/// Where a build is.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct BuildStatus {
    /// The JIG being built
    pub jig_id: JigId,
    /// The current step, 1–5 (AR6's checklist)
    pub step: u8,
    /// Questions written so far
    pub questions_written: u32,
    /// Questions checked
    pub questions_checked: u32,
    /// The number of questions: asked for, then (from the check on) the final count
    pub total: u32,
    /// The last five questions written
    pub latest: Vec<LatestQuestion>,
    /// The JIG is built
    pub done: bool,
    /// Set when the last step failed; `advance` again retries it
    pub error: Option<BuildError>,
    /// Pages of the sources read
    pub pages: Option<u32>,
    /// How many activities the JIG has (known at the end)
    pub activities: u32,
    /// The questions are ready and wait for the teacher's approval; `advance` does nothing
    /// until then
    #[serde(default)]
    pub awaiting_review: bool,
}

make_path_parts!(RegeneratePath => "/v1/jig/{}/question-bank/regenerate" => JigId);

/// Rewrite one question, or all of them.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct RegenerateRequest {
    /// The question to rewrite; `None` for all
    #[serde(default)]
    pub question_id: Option<QuestionId>,
    /// The bank as the teacher has it now (unsaved edits included); `None` for the saved bank
    #[serde(default)]
    pub questions: Option<Vec<QuestionInput>>,
}

/// Propose one-word answers.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ShortenRequest {
    /// The bank as the teacher has it now (unsaved edits included); `None` for the saved bank
    #[serde(default)]
    pub questions: Option<Vec<QuestionInput>>,
}

/// A proposed bank (not saved).
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ProposedBank {
    /// The bank with the proposals in place
    pub proposed_bank: QuestionBank,
    /// The questions that changed
    pub changed: Vec<QuestionId>,
    /// The uploaded sources have expired, so the questions were written from the topic
    #[serde(default)]
    pub sources_expired: bool,
}

make_path_parts!(ShortenPath => "/v1/jig/{}/question-bank/shorten" => JigId);
