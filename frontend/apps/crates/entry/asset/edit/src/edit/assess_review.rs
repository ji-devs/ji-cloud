//! Assess & Review JIGs in the editor: the question bank (AR7), the settings (AR8) and the
//! theme picker (AR8b). The bank is the source of truth; saving it rewrites every activity.

use std::rc::Rc;

use components::{
    audio::input::{AudioInput, AudioInputCallbacks, AudioInputMode, AudioInputOptions},
    overlay::handle::OverlayHandle,
};
use dominator::{clone, html, Dom};
use futures_signals::{
    map_ref,
    signal::{always, Mutable, SignalExt},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use shared::{
    api::endpoints::{ai_creator, module},
    domain::{
        ai_creator::{
            AiCreatorJobId, ApprovePath, ProposedBank, RegeneratePath, RegenerateRequest,
            ShortenPath, ShortenRequest,
        },
        asset::{AssetId, DraftOrLive},
        jig::{
            assess_review::{
                compute_fits, deal, min_questions_for,
                themes::{theme_by_str_id, theme_info, ThemeCategory, THEMES},
                AssessReviewThemePath, AssessReviewThemeRequest, AssessReviewUpdatePath,
                AssessReviewUpdateRequest, Question, QuestionBankGetDraftPath,
                QuestionBankResponse, QuestionBankUpdatePath, QuestionBankUpdateRequest,
                QuestionId, QuestionInput, ACTIVITY_KINDS, MAX_ANSWER_CHARS, MAX_QUESTION_CHARS,
            },
            JigId,
        },
        module::{
            body::Audio, LiteModule, ModuleDeletePath, ModuleDeleteRequest, ModuleId, ModuleKind,
        },
    },
};
use utils::{events, paywall, prelude::ApiEndpointExt, routes::JigEditRoute, unwrap::UnwrapJiExt};
use uuid::Uuid;
use wasm_bindgen::JsValue;
use wasm_bindgen_futures::spawn_local;

use super::{actions::jig_actions::load_jig, AssetEditState};

const STR_UNAVAILABLE: &str = "The AI Creator isn't available right now. Please try again later.";
const STR_RATE_LIMITED: &str =
    "That's a lot of requests in a short time. Please try again in a little while.";
const STR_INVALID: &str = "Please check the questions: each needs a question and an answer (up to 300 and 100 characters), and no two answers can be the same.";
const STR_RECORDING: &str = "Finish the voiceover you're recording first.";
const STR_TOO_FEW: &str =
    "There are too few questions for your activities. Add some more, then build your JIG.";
const STR_EXPIRED: &str = "Your uploaded lesson has expired, so I wrote these from the topic.";

fn js<T: Serialize>(value: &T) -> JsValue {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .unwrap_ji()
}

/// The short label of an activity in the bank's "can go in" column
fn short_label(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::CardQuiz => "MC",
        ModuleKind::Matching => "Ma",
        ModuleKind::Memory => "Me",
        ModuleKind::WordPuzzles => "WP",
        ModuleKind::Flashcards => "Fl",
        _ => "",
    }
}

/// The long label of an activity
fn activity_label(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::CardQuiz => "Multiple Choice",
        ModuleKind::Matching => "Matching",
        ModuleKind::Memory => "Memory Game",
        ModuleKind::WordPuzzles => "Word Puzzles",
        ModuleKind::Flashcards => "Flashcards",
        _ => kind.as_str(),
    }
}

fn status_text(status: u16) -> &'static str {
    match status {
        400 => STR_INVALID,
        429 => STR_RATE_LIMITED,
        _ => STR_UNAVAILABLE,
    }
}

/// The draft's bank, and with it whether a build is unfinished; `None` if it isn't an Assess &
/// Review JIG (or can't be had).
pub(super) async fn load_bank(jig_id: JigId) -> Option<QuestionBankResponse> {
    let (res, status) = ai_creator::QuestionBankGetDraft::api_with_auth_status(
        QuestionBankGetDraftPath(jig_id),
        None,
    )
    .await;
    if matches!(status, 401 | 403) {
        utils::fetch::side_effect_status_code(status).await;
    }
    res.ok()
}

/// The bank of a finished JIG; opens the AI Creator panel when the build never finished.
async fn fetch_bank(editor: &AssetEditState, jig_id: JigId) -> Option<QuestionBankResponse> {
    let data = load_bank(jig_id).await?;
    if data.unfinished_job.is_some() {
        editor.ai_unfinished.set_neq(true);
        return None;
    }
    Some(data)
}

/// For an Assess & Review JIG whose build never finished: back to the AI Creator panel
pub fn check_unfinished(editor: &Rc<AssetEditState>, jig_id: JigId) {
    spawn_local(clone!(editor => async move {
        let _ = fetch_bank(&editor, jig_id).await;
    }));
}

/// Reload the JIG into the editor (modules, completeness, sidebar) and ask for thumbnails of
/// the given modules
pub(super) async fn refresh_editor(
    editor: &Rc<AssetEditState>,
    jig_id: JigId,
    screenshots: &[LiteModule],
) {
    for module in screenshots {
        let module = module.clone();
        spawn_local(async move {
            utils::screenshot::call_screenshot_service(
                AssetId::JigId(jig_id),
                module.id,
                module.kind,
                DraftOrLive::Draft,
            )
            .await;
        });
    }
    if let Ok(jig) = load_jig(jig_id).await {
        editor.asset.as_jig().fill_from_jig(jig.clone());
        editor.get_jig_spots(&jig);
    }
}

fn activity_modules(editor: &AssetEditState) -> Vec<LiteModule> {
    editor
        .asset
        .as_jig()
        .modules
        .lock_ref()
        .iter()
        .filter(|m| ACTIVITY_KINDS.contains(&m.kind))
        .cloned()
        .collect()
}

// ---------------------------------------------------------------------------------------------
// AR7: the question bank
// ---------------------------------------------------------------------------------------------

#[derive(Clone, Debug)]
struct Row {
    id: QuestionId,
    question: String,
    answer: String,
    source_ref: Option<String>,
    audio: Option<Audio>,
    proposal: Option<(String, String)>,
    is_new: bool,
}

/// Whether a question or its answer is too long for the cards
fn too_long(question: &str, answer: &str) -> bool {
    question.trim().chars().count() > MAX_QUESTION_CHARS
        || answer.trim().chars().count() > MAX_ANSWER_CHARS
}

impl Row {
    /// Take the proposal. A voiceover of the old wording goes, since it no longer matches.
    fn accept(&mut self) {
        if let Some((question, answer)) = self.proposal.take() {
            if question != self.question {
                self.audio = None;
            }
            self.question = question;
            self.answer = answer;
        }
    }
}

#[derive(Deserialize)]
struct IdDetail {
    id: String,
}
#[derive(Deserialize)]
struct RowDetail {
    id: String,
    question: String,
    answer: String,
}

dominator_helpers::make_custom_event_serde!("save-row", SaveRow, RowDetail);
dominator_helpers::make_custom_event_serde!("delete-row", DeleteRow, IdDetail);
dominator_helpers::make_custom_event_serde!("regenerate", RegenerateOne, IdDetail);
dominator_helpers::make_custom_event_serde!("accept", AcceptOne, IdDetail);
dominator_helpers::make_custom_event_serde!("reject", RejectOne, IdDetail);
dominator_helpers::make_custom_event!(AddRow, "add");
dominator_helpers::make_custom_event!(RegenerateAll, "regenerate-all");
dominator_helpers::make_custom_event!(AcceptAll, "accept-all");
dominator_helpers::make_custom_event!(RejectAll, "reject-all");
dominator_helpers::make_custom_event!(Shorten, "shorten");
dominator_helpers::make_custom_event!(DropWordPuzzles, "drop-word-puzzles");
dominator_helpers::make_custom_event!(ShowAll, "show-all");
dominator_helpers::make_custom_event!(SaveBank, "save");
dominator_helpers::make_custom_event!(BankReady, "ready");
dominator_helpers::make_custom_event!(BackToBrief, "back");
dominator_helpers::make_custom_event_serde!("voiceover", ToggleVoiceover, IdDetail);

/// AR7
pub struct QuestionBankPage {
    editor: Rc<AssetEditState>,
    jig_id: JigId,
    data: Mutable<Option<QuestionBankResponse>>,
    rows: Mutable<Vec<Row>>,
    show_all: Mutable<bool>,
    busy: Mutable<bool>,
    message: Mutable<String>,
    word_puzzles_dropped: Mutable<bool>,
    /// The question whose voiceover recorder is open
    voiceover: Mutable<Option<(QuestionId, Rc<AudioInput>)>>,
    /// The AI Creator's review, before the modules are made; `None` for the bank of a built JIG
    review: Option<Review>,
    /// "Back to the brief?" is being asked
    confirm_back: Mutable<bool>,
}

/// The review of a build's questions
pub(super) struct Review {
    /// The build
    pub job_id: AiCreatorJobId,
    /// The teacher approved the questions: the build can go on
    pub on_approved: Box<dyn Fn()>,
    /// The teacher wants to change the brief
    pub on_back: Box<dyn Fn()>,
}

impl QuestionBankPage {
    /// The page for a JIG
    pub fn new(editor: Rc<AssetEditState>, jig_id: JigId) -> Rc<Self> {
        Self::new_with(editor, jig_id, None)
    }

    /// The review of a build's questions, before its modules are made
    pub(super) fn new_review(
        editor: Rc<AssetEditState>,
        jig_id: JigId,
        review: Review,
    ) -> Rc<Self> {
        Self::new_with(editor, jig_id, Some(review))
    }

    fn new_with(editor: Rc<AssetEditState>, jig_id: JigId, review: Option<Review>) -> Rc<Self> {
        Rc::new(Self {
            editor,
            jig_id,
            data: Mutable::new(None),
            rows: Mutable::new(Vec::new()),
            show_all: Mutable::new(false),
            busy: Mutable::new(false),
            message: Mutable::new(String::new()),
            word_puzzles_dropped: Mutable::new(false),
            voiceover: Mutable::new(None),
            review,
            confirm_back: Mutable::new(false),
        })
    }

    fn load(self: &Rc<Self>) {
        let state = self;
        spawn_local(clone!(state => async move {
            let data = if state.review.is_some() {
                load_bank(state.jig_id).await
            } else {
                fetch_bank(&state.editor, state.jig_id).await
            };
            if let Some(data) = data {
                state.rows.set(data.bank.questions.iter().map(|q| Row {
                    id: q.id,
                    question: q.question.clone(),
                    answer: q.answer.clone(),
                    source_ref: q.source_ref.clone(),
                    audio: q.audio.clone(),
                    proposal: None,
                    is_new: false,
                }).collect());
                state.data.set(Some(data));
            }
        }));
    }

    fn row_mut(&self, id: &str, f: impl FnOnce(&mut Row)) {
        if let Ok(id) = id.parse::<QuestionId>() {
            if let Some(row) = self.rows.lock_mut().iter_mut().find(|r| r.id == id) {
                f(row);
            }
        }
    }

    fn apply_proposal(&self, proposed: ProposedBank) {
        let mut rows = self.rows.lock_mut();
        for id in &proposed.changed {
            if let (Some(row), Some(q)) = (
                rows.iter_mut().find(|r| r.id == *id),
                proposed
                    .proposed_bank
                    .questions
                    .iter()
                    .find(|q| q.id == *id),
            ) {
                row.proposal = Some((q.question.clone(), q.answer.clone()));
            }
        }
        drop(rows);
        self.message.set(if proposed.sources_expired {
            STR_EXPIRED.to_owned()
        } else if proposed.changed.is_empty() {
            "No changes were proposed.".to_owned()
        } else {
            String::new()
        });
    }

    fn regenerate(self: &Rc<Self>, question_id: Option<QuestionId>) {
        let state = self;
        state.busy.set(true);
        state.message.set("Writing…".to_owned());
        spawn_local(clone!(state => async move {
            let (res, status) = ai_creator::Regenerate::api_with_auth_status(
                RegeneratePath(state.jig_id),
                Some(RegenerateRequest { question_id, questions: Some(state.current_questions()) }),
            ).await;
            state.busy.set(false);
            match res {
                Ok(proposed) => state.apply_proposal(proposed),
                Err(_) => state.message.set(status_text(status).to_owned()),
            }
        }));
    }

    fn shorten(self: &Rc<Self>) {
        let state = self;
        state.busy.set(true);
        state.message.set("Shortening…".to_owned());
        spawn_local(clone!(state => async move {
            let (res, status) = ai_creator::Shorten::api_with_auth_status(
                ShortenPath(state.jig_id),
                Some(ShortenRequest { questions: Some(state.current_questions()) }),
            ).await;
            state.busy.set(false);
            match res {
                Ok(proposed) => state.apply_proposal(proposed),
                Err(_) => state.message.set(status_text(status).to_owned()),
            }
        }));
    }

    fn drop_word_puzzles(self: &Rc<Self>) {
        let state = self;
        let module = state
            .editor
            .asset
            .as_jig()
            .modules
            .lock_ref()
            .iter()
            .find(|m| m.kind == ModuleKind::WordPuzzles)
            .cloned();
        state.word_puzzles_dropped.set(true);
        if let Some(module) = module {
            spawn_local(clone!(state => async move {
                let _ = module::Delete::api_with_auth_status(
                    ModuleDeletePath(module.id),
                    Some(ModuleDeleteRequest { parent_id: AssetId::JigId(state.jig_id) }),
                ).await;
                refresh_editor(&state.editor, state.jig_id, &[]).await;
            }));
        }
    }

    /// The bank as the teacher has it now
    fn current_questions(&self) -> Vec<QuestionInput> {
        self.rows
            .lock_ref()
            .iter()
            .filter(|r| !r.question.trim().is_empty() || !r.answer.trim().is_empty())
            .map(|r| QuestionInput {
                id: r.id,
                question: r.question.clone(),
                answer: r.answer.clone(),
                source_ref: r.source_ref.clone(),
                audio: r.audio.clone(),
            })
            .collect()
    }

    /// Whether the teacher has changes that aren't saved yet
    fn has_changes(&self) -> bool {
        let data = self.data.lock_ref();
        let Some(data) = data.as_ref() else {
            return false;
        };
        let now = self.current_questions();
        now.len() != data.bank.questions.len()
            || now.iter().zip(&data.bank.questions).any(|(now, saved)| {
                now.id != saved.id
                    || now.question != saved.question
                    || now.answer != saved.answer
                    || now.audio != saved.audio
            })
    }

    /// A voiceover is being recorded or uploaded: say so, and stay where we are
    fn recording(&self) -> bool {
        let recording = self
            .voiceover
            .lock_ref()
            .as_ref()
            .is_some_and(|(_, input)| {
                matches!(
                    input.mode.get_cloned(),
                    AudioInputMode::Recording | AudioInputMode::Uploading
                )
            });
        if recording {
            self.message.set(STR_RECORDING.to_owned());
        }
        recording
    }

    /// Open the voiceover recorder of a question, or close it
    fn toggle_voiceover(self: &Rc<Self>, id: QuestionId) {
        let state = self;
        if state.recording() {
            return;
        }
        let open = state.voiceover.lock_ref().as_ref().map(|(open, _)| *open);
        if open == Some(id) {
            state.voiceover.set(None);
            return;
        }
        let audio = state
            .rows
            .lock_ref()
            .iter()
            .find(|r| r.id == id)
            .and_then(|r| r.audio.clone());
        let set_audio = clone!(state => move |audio: Option<Audio>| {
            if let Some(row) = state.rows.lock_mut().iter_mut().find(|r| r.id == id) {
                row.audio = audio;
            }
            state.message.set(String::new());
        });
        let input = AudioInput::new(
            AudioInputOptions::new(Some(always(audio))),
            AudioInputCallbacks::new(
                Some(clone!(set_audio => move |audio| set_audio(Some(audio)))),
                Some(move || set_audio(None)),
            ),
        );
        state.voiceover.set(Some((id, input)));
    }

    /// Say that something didn't work
    pub(super) fn show_unavailable(&self) {
        self.message.set(STR_UNAVAILABLE.to_owned());
    }

    /// "Ready": save what's unsaved, then go on: open the sidebar, where the JIG can be
    /// previewed, or in a review make the modules
    fn ready(self: &Rc<Self>) {
        if self.recording() {
            return;
        }
        if self.has_changes() {
            self.save(true);
        } else {
            self.go_on();
        }
    }

    fn go_on(self: &Rc<Self>) {
        let state = self;
        let Some(review) = &state.review else {
            state.editor.open_sidebar();
            return;
        };
        let path = ApprovePath(review.job_id);
        state.busy.set(true);
        spawn_local(clone!(state => async move {
            let (res, status) = ai_creator::Approve::api_with_auth_status(path, None).await;
            state.busy.set(false);
            match (res, &state.review) {
                // 409: approved already, in another tab
                (Ok(_), Some(review)) => (review.on_approved)(),
                (_, Some(review)) if status == 409 => (review.on_approved)(),
                _ if status == 400 => state.message.set(STR_TOO_FEW.to_owned()),
                _ => state.message.set(status_text(status).to_owned()),
            }
        }));
    }

    fn save(self: &Rc<Self>, then_go_on: bool) {
        let state = self;
        if state.recording() {
            return;
        }
        let questions = state.current_questions();
        if let Some(n) = questions
            .iter()
            .position(|q| too_long(&q.question, &q.answer))
        {
            state.message.set(format!(
                "Question {} is too long for the cards. Keep questions to {MAX_QUESTION_CHARS} characters and answers to {MAX_ANSWER_CHARS}.",
                n + 1
            ));
            return;
        }
        state.busy.set(true);
        state.message.set("Saving…".to_owned());
        spawn_local(clone!(state => async move {
            let (res, status) = ai_creator::QuestionBankUpdate::api_with_auth_status(
                QuestionBankUpdatePath(state.jig_id),
                Some(QuestionBankUpdateRequest { questions }),
            ).await;
            state.busy.set(false);
            match res {
                Ok(bank) => {
                    state.message.set(if state.review.is_some() {
                        "Saved.".to_owned()
                    } else {
                        "Saved. Every activity now uses these questions.".to_owned()
                    });
                    if let Some(data) = state.data.lock_mut().as_mut() {
                        data.bank = bank;
                    }
                    for row in state.rows.lock_mut().iter_mut() {
                        row.is_new = false;
                    }
                    if state.review.is_none() {
                        let modules = activity_modules(&state.editor);
                        refresh_editor(&state.editor, state.jig_id, &modules).await;
                    }
                    if then_go_on {
                        state.go_on();
                    }
                }
                Err(_) => state.message.set(status_text(status).to_owned()),
            }
        }));
    }

    /// The rows for the element, with the "can go in" chips
    fn rows_js(&self, rows: &[Row], data: &QuestionBankResponse) -> JsValue {
        let mut questions: Vec<Question> = rows
            .iter()
            .map(|r| {
                let (question, answer) = r
                    .proposal
                    .clone()
                    .unwrap_or((r.question.clone(), r.answer.clone()));
                Question {
                    id: r.id,
                    question,
                    answer,
                    fits: Vec::new(),
                    source_ref: r.source_ref.clone(),
                    audio: None,
                }
            })
            .collect();
        compute_fits(&mut questions, data.bank.word_language());
        let kinds = self.kinds(data);
        let rows: Vec<Value> = rows
            .iter()
            .zip(&questions)
            .map(|(row, q)| {
                json!({
                    "id": row.id.to_string(),
                    "question": row.question,
                    "answer": row.answer,
                    "sourceRef": row.source_ref,
                    "isNew": row.is_new,
                    "hasVoiceover": row.audio.is_some(),
                    "tooLong": too_long(&q.question, &q.answer),
                    "proposal": row.proposal.as_ref().map(|(q, a)| json!({ "question": q, "answer": a })),
                    "fits": kinds.iter().map(|k| json!({ "label": short_label(*k), "fits": q.fits(*k) })).collect::<Vec<_>>(),
                })
            })
            .collect();
        js(&rows)
    }

    /// The activities of the JIG (and Word Puzzles when it was asked for), or in a review the
    /// ones asked for
    fn kinds(&self, data: &QuestionBankResponse) -> Vec<ModuleKind> {
        if self.review.is_some() {
            return ACTIVITY_KINDS
                .into_iter()
                .filter(|k| data.bank.brief.activities.contains(k))
                .collect();
        }
        ACTIVITY_KINDS
            .into_iter()
            .filter(|k| {
                data.activities.iter().any(|a| a.kind == *k)
                    || (*k == ModuleKind::WordPuzzles
                        && data.bank.brief.activities.contains(k)
                        && !self.word_puzzles_dropped.get())
            })
            .collect()
    }

    /// ARX6: (text, offer shorten, "use k activities" label)
    fn notice(&self, rows: &[Row], data: &QuestionBankResponse) -> (String, bool, String) {
        if self.word_puzzles_dropped.get()
            || !data
                .bank
                .brief
                .activities
                .contains(&ModuleKind::WordPuzzles)
        {
            return (String::new(), false, String::new());
        }
        let mut questions: Vec<Question> = rows
            .iter()
            .map(|r| Question {
                id: r.id,
                question: r.question.clone(),
                answer: r.answer.clone(),
                fits: Vec::new(),
                source_ref: None,
                audio: None,
            })
            .collect();
        compute_fits(&mut questions, data.bank.word_language());
        let fit = questions
            .iter()
            .filter(|q| q.fits(ModuleKind::WordPuzzles))
            .count();
        let not_fit = questions.len() - fit;
        let others = self
            .kinds(data)
            .iter()
            .filter(|k| **k != ModuleKind::WordPuzzles)
            .count();
        let has_module = data
            .activities
            .iter()
            .any(|a| a.kind == ModuleKind::WordPuzzles);
        if self.review.is_some() {
            if fit < min_questions_for(ModuleKind::WordPuzzles) {
                return (
                    format!("Only **{fit}** questions have one-word answers, so Word Puzzles will be left out."),
                    true,
                    String::new(),
                );
            }
        } else if !has_module {
            return (String::new(), false, String::new());
        }
        if fit < min_questions_for(ModuleKind::WordPuzzles) {
            (
                format!("Only **{fit}** questions have one-word answers, so Word Puzzles would be very short."),
                true,
                format!("Use {others} activities instead"),
            )
        } else if not_fit > 0 {
            (
                format!(
                    "**{not_fit} {} go in Word Puzzles** — {} more than one word. {} go in the other {others} activities.",
                    if not_fit == 1 { "question can't" } else { "questions can't" },
                    if not_fit == 1 { "its answer is" } else { "their answers are" },
                    if not_fit == 1 { "It'll" } else { "They'll" },
                ),
                true,
                String::new(),
            )
        } else {
            (String::new(), false, String::new())
        }
    }

    /// The page
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        state.load();
        html!("ai-question-bank", {
            .prop("slot", "main")
            .after_removed(clone!(state => move |_| state.voiceover.set(None)))
            .prop("review", state.review.is_some())
            .prop_signal("kicker", state.rows.signal_ref(clone!(state => move |rows| if state.review.is_some() {
                format!("{} QUESTIONS", rows.len())
            } else {
                format!("QUESTION BANK READY · {} QUESTIONS", rows.len())
            })))
            .apply(clone!(state => move |dom| if state.review.is_some() {
                dom.prop("heading", "Check your questions")
            } else {
                dom.prop_signal("heading", state.editor.asset.as_jig().display_name.signal_cloned())
            }))
            .prop_signal("sourceLine", state.data.signal_ref(|data| {
                let Some(data) = data else { return String::new() };
                if data.bank.sources.is_empty() {
                    "Written by AI.".to_owned()
                } else {
                    let names = data.bank.sources.iter().map(|s| s.name.clone()).collect::<Vec<_>>().join(", ");
                    format!("Written from **{names}**. Each question shows where it came from.")
                }
            }))
            .prop_signal("rows", map_ref! {
                let rows = state.rows.signal_cloned(),
                let data = state.data.signal_cloned(),
                let _dropped = state.word_puzzles_dropped.signal() => (rows.clone(), data.clone())
            }.map(clone!(state => move |(rows, data)| match data {
                Some(data) => state.rows_js(&rows, &data),
                None => js(&Vec::<Value>::new()),
            })))
            .prop_signal("notice", map_ref! {
                let rows = state.rows.signal_cloned(),
                let data = state.data.signal_cloned(),
                let _dropped = state.word_puzzles_dropped.signal() => (rows.clone(), data.clone())
            }.map(clone!(state => move |(rows, data)| data.map(|data| state.notice(&rows, &data)).unwrap_or_default())).map(|(text, shorten, drop)| {
                js(&json!({ "text": text, "shorten": shorten, "drop": drop }))
            }))
            .prop_signal("total", state.rows.signal_ref(|rows| rows.len() as u32))
            .prop_signal("showAll", state.show_all.signal())
            .prop_signal("dirty", map_ref! {
                let _rows = state.rows.signal_ref(|_| ()),
                let _data = state.data.signal_ref(|_| ()) => ()
            }.map(clone!(state => move |_| state.has_changes())))
            .prop_signal("busy", state.busy.signal())
            .prop_signal("message", state.message.signal_cloned())
            .event(clone!(state => move |_: AddRow| {
                let id = QuestionId(Uuid::new_v4());
                state.rows.lock_mut().push(Row {
                    id,
                    question: String::new(),
                    answer: String::new(),
                    source_ref: None,
                    audio: None,
                    proposal: None,
                    is_new: true,
                });
                state.show_all.set(true);
            }))
            .event(clone!(state => move |e: SaveRow| {
                let data = e.data();
                let mut stale = false;
                state.row_mut(&data.id, |row| {
                    stale = row.audio.is_some() && row.question != data.question;
                    row.question = data.question;
                    row.answer = data.answer;
                });
                if stale {
                    state.message.set("You changed a question that has a voiceover. Check that the recording still matches.".to_owned());
                }
            }))
            .event(clone!(state => move |e: DeleteRow| {
                if let Ok(id) = e.data().id.parse::<QuestionId>() {
                    let open = state.voiceover.lock_ref().as_ref().map(|(open, _)| *open);
                    if open == Some(id) {
                        if state.recording() {
                            return;
                        }
                        state.voiceover.set(None);
                    }
                    state.rows.lock_mut().retain(|r| r.id != id);
                }
            }))
            .event(clone!(state => move |e: RegenerateOne| {
                if let Ok(id) = e.data().id.parse::<QuestionId>() {
                    state.regenerate(Some(id));
                }
            }))
            .event(clone!(state => move |_: RegenerateAll| state.regenerate(None)))
            .event(clone!(state => move |e: AcceptOne| {
                state.voiceover.set(None);
                state.row_mut(&e.data().id, Row::accept);
            }))
            .event(clone!(state => move |e: RejectOne| state.row_mut(&e.data().id, |row| row.proposal = None)))
            .event(clone!(state => move |_: AcceptAll| {
                state.voiceover.set(None);
                state.rows.lock_mut().iter_mut().for_each(Row::accept);
            }))
            .event(clone!(state => move |_: RejectAll| {
                for row in state.rows.lock_mut().iter_mut() {
                    row.proposal = None;
                }
            }))
            .event(clone!(state => move |_: Shorten| state.shorten()))
            .event(clone!(state => move |_: DropWordPuzzles| state.drop_word_puzzles()))
            .event(clone!(state => move |_: ShowAll| state.show_all.set(true)))
            .event(clone!(state => move |_: SaveBank| state.save(false)))
            .event(clone!(state => move |_: BankReady| state.ready()))
            .event(clone!(state => move |_: BackToBrief| state.confirm_back.set(true)))
            .child_signal(state.confirm_back.signal().map(clone!(state => move |confirm| confirm.then(|| {
                html!("empty-fragment", {
                    .apply(OverlayHandle::lifecycle(clone!(state => move || html!("modal-confirm", {
                        .prop("title", "Go back to the brief?")
                        .prop("content", "These questions will be deleted. I'll write new ones from your brief.")
                        .prop("cancel_text", "Keep these questions")
                        .prop("confirm_text", "Go back")
                        .event(clone!(state => move |_: events::CustomCancel| state.confirm_back.set(false)))
                        .event(clone!(state => move |_: events::CustomConfirm| {
                            state.confirm_back.set(false);
                            if let Some(review) = &state.review {
                                (review.on_back)();
                            }
                        }))
                    }))))
                })
            }))))
            .event(clone!(state => move |e: ToggleVoiceover| {
                if let Ok(id) = e.data().id.parse::<QuestionId>() {
                    state.toggle_voiceover(id);
                }
            }))
            .prop_signal("voiceoverId", state.voiceover.signal_ref(|v| v.as_ref().map(|(id, _)| id.to_string()).unwrap_or_default()))
            .child_signal(state.voiceover.signal_ref(|v| {
                v.as_ref().map(|(_, input)| AudioInput::render(Rc::clone(input), Some("voiceover")))
            }))
        })
    }
}

// ---------------------------------------------------------------------------------------------
// AR8 and AR8b: the settings and the theme picker
// ---------------------------------------------------------------------------------------------

#[derive(Deserialize)]
struct SelectDetail {
    id: String,
}
#[derive(Deserialize)]
struct TargetDetail {
    target: String,
}

dominator_helpers::make_custom_event!(ToggleReshuffle, "toggle-reshuffle");
dominator_helpers::make_custom_event!(EditBank, "edit-bank");
dominator_helpers::make_custom_event!(OpenActivity, "open-activity");
dominator_helpers::make_custom_event!(ChangeLook, "change-look");
dominator_helpers::make_custom_event!(SettingsDone, "done");
dominator_helpers::make_custom_event_serde!("select", SelectTheme, SelectDetail);
dominator_helpers::make_custom_event_serde!("apply-to", ApplyTo, TargetDetail);
dominator_helpers::make_custom_event!(PickerDone, "done");
dominator_helpers::make_custom_event!(PickerClose, "close");

/// AR8, with AR8b as an overlay
pub struct SettingsPage {
    editor: Rc<AssetEditState>,
    jig_id: JigId,
    data: Mutable<Option<QuestionBankResponse>>,
    reshuffle: Mutable<bool>,
    picker: Mutable<bool>,
    picked: Mutable<shared::domain::module::body::ThemeId>,
    apply_to: Mutable<Option<ModuleId>>,
    busy: Mutable<bool>,
    error: Mutable<String>,
}

impl SettingsPage {
    /// The page for a JIG; `picker` opens AR8b at once
    pub fn new(editor: Rc<AssetEditState>, jig_id: JigId, picker: bool) -> Rc<Self> {
        let theme = editor.asset.as_jig().theme.get();
        Rc::new(Self {
            editor,
            jig_id,
            data: Mutable::new(None),
            reshuffle: Mutable::new(true),
            picker: Mutable::new(picker),
            picked: Mutable::new(theme),
            apply_to: Mutable::new(None),
            busy: Mutable::new(false),
            error: Mutable::new(String::new()),
        })
    }

    fn load(self: &Rc<Self>) {
        let state = self;
        spawn_local(clone!(state => async move {
            if let Some(data) = fetch_bank(&state.editor, state.jig_id).await {
                state.reshuffle.set(data.settings.reshuffle_every_play);
                state.data.set(Some(data));
            }
        }));
    }

    fn toggle_reshuffle(self: &Rc<Self>) {
        let state = self;
        let value = !state.reshuffle.get();
        state.reshuffle.set(value);
        spawn_local(clone!(state => async move {
            let (res, _) = ai_creator::AssessReviewUpdate::api_with_auth_status(
                AssessReviewUpdatePath(state.jig_id),
                Some(AssessReviewUpdateRequest { reshuffle_every_play: Some(value) }),
            ).await;
            match res {
                Ok(settings) => state.reshuffle.set(settings.reshuffle_every_play),
                Err(_) => state.reshuffle.set(!value),
            }
        }));
    }

    fn open_first_activity(&self) {
        if let Some(module) = activity_modules(&self.editor).first() {
            self.editor.go_jig(JigEditRoute::Module(module.id));
        }
    }

    /// The theme the picker changes now: the JIG's (for all activities), else the JIG's too
    /// (one activity's own theme isn't loaded here)
    fn current_theme(&self) -> shared::domain::module::body::ThemeId {
        self.editor.asset.as_jig().theme.get()
    }

    fn select_theme(&self, id: &str) {
        let Some(theme) = theme_by_str_id(id) else {
            return;
        };
        let info = theme_info(theme);
        // an already-set Pro theme stays; choosing a new one follows the plan
        if info.premium && theme != self.current_theme() && !paywall::can_use_theme(true) {
            paywall::dialog_image_theme(
                "
                Looking to access our premium themes and images?
                Upgrade now for UNLIMITED premium assets.
            ",
            );
            return;
        }
        self.picked.set(theme);
    }

    fn done(self: &Rc<Self>) {
        let state = self;
        let theme = state.picked.get();
        let module_ids = state.apply_to.get().map(|id| vec![id]);
        state.busy.set(true);
        spawn_local(clone!(state => async move {
            let (res, _) = ai_creator::AssessReviewTheme::api_with_auth_status(
                AssessReviewThemePath(state.jig_id),
                Some(AssessReviewThemeRequest { theme, module_ids: module_ids.clone() }),
            ).await;
            state.busy.set(false);
            state.error.set(if res.is_ok() { String::new() } else { STR_UNAVAILABLE.to_owned() });
            if res.is_ok() {
                let modules: Vec<LiteModule> = state.editor.asset.as_jig().modules.lock_ref().iter()
                    .filter(|m| module_ids.as_ref().map_or(true, |ids| ids.contains(&m.id)))
                    .cloned()
                    .collect();
                refresh_editor(&state.editor, state.jig_id, &modules).await;
                state.picker.set(false);
            }
        }));
    }

    fn plays(data: &QuestionBankResponse) -> JsValue {
        let index_of = |id: &QuestionId| {
            data.bank
                .questions
                .iter()
                .position(|q| q.id == *id)
                .map_or(0, |i| i + 1)
        };
        let plays: Vec<Vec<Value>> = [1u64, 2]
            .iter()
            .map(|seed| {
                deal(&data.bank.questions, &data.activities, *seed)
                    .iter()
                    .zip(&data.activities)
                    .map(|(entry, activity)| json!({
                        "label": activity_label(activity.kind),
                        "questions": entry.question_ids.iter().map(index_of).collect::<Vec<_>>(),
                    }))
                    .collect()
            })
            .collect();
        js(&plays)
    }

    fn render_picker(self: &Rc<Self>) -> Dom {
        let state = self;
        let themes: Vec<Value> = THEMES
            .iter()
            .map(|t| json!({ "id": t.str_id(), "label": t.label_en, "category": t.category.label(), "premium": t.premium }))
            .collect();
        let categories: Vec<&str> = ThemeCategory::ALL.iter().map(|c| c.label()).collect();
        let activities: Vec<Value> = activity_modules(&state.editor)
            .iter()
            .map(|m| json!({ "id": m.id.0.to_string(), "label": activity_label(m.kind) }))
            .collect();
        html!("ai-theme-picker", {
            .prop("themes", js(&themes))
            .prop("categories", js(&categories))
            .prop("activities", js(&activities))
            .prop_signal("selected", state.picked.signal().map(|t| theme_info(t).str_id()))
            .prop_signal("aiPick", state.data.signal_ref(|d| d.as_ref().and_then(|d| d.bank.brief.theme).map_or("", |t| theme_info(t).str_id())))
            .prop_signal("aiPickLabel", state.data.signal_ref(|d| d.as_ref().and_then(|d| d.bank.brief.theme).map_or("", |t| theme_info(t).label_en)))
            .prop_signal("topic", state.data.signal_ref(|d| d.as_ref().map(|d| d.settings.topic.clone()).unwrap_or_default()))
            .prop_signal("applyTo", state.apply_to.signal().map(|t| t.map_or("all".to_owned(), |id| id.0.to_string())))
            .prop_signal("busy", state.busy.signal())
            .prop_signal("error", state.error.signal_cloned())
            .event(clone!(state => move |e: SelectTheme| state.select_theme(&e.data().id)))
            .event(clone!(state => move |e: ApplyTo| {
                let target = e.data().target;
                state.apply_to.set(if target == "all" { None } else { target.parse::<ModuleId>().ok() });
            }))
            .event(clone!(state => move |_: PickerDone| state.done()))
            .event(clone!(state => move |_: PickerClose| state.picker.set(false)))
        })
    }

    /// The page
    pub fn render(self: Rc<Self>) -> Dom {
        let state = self;
        state.load();
        let jig = state.editor.asset.as_jig();
        html!("empty-fragment", {
            .prop("slot", "main")
            .style("display", "contents")
            .child(html!("ai-review-settings", {
                .prop_signal("count", state.data.signal_ref(|d| d.as_ref().map_or(0, |d| d.bank.questions.len() as u32)))
                .prop_signal("activities", state.data.signal_ref(|d| d.as_ref().map_or(0, |d| d.activities.len() as u32)))
                .prop_signal("reshuffle", state.reshuffle.signal())
                .prop_signal("perPlaySummary", state.data.signal_ref(|d| d.as_ref().map(|d| {
                    d.activities.iter().map(|a| format!("{} {}", a.questions_per_play, short_label(a.kind))).collect::<Vec<_>>().join(" · ")
                }).unwrap_or_default()))
                .prop_signal("themeId", jig.theme.signal().map(|t| theme_info(t).str_id()))
                .prop_signal("themeLabel", jig.theme.signal().map(|t| theme_info(t).label_en))
                .prop_signal("aiPicked", map_ref! {
                    let theme = jig.theme.signal(),
                    let data = state.data.signal_cloned() => data.as_ref().and_then(|d| d.bank.brief.theme) == Some(*theme)
                })
                .prop_signal("topic", state.data.signal_ref(|d| d.as_ref().map(|d| d.settings.topic.clone()).unwrap_or_default()))
                .prop_signal("plays", state.data.signal_ref(|d| d.as_ref().map_or_else(|| js(&Vec::<Value>::new()), Self::plays)))
                .event(clone!(state => move |_: ToggleReshuffle| state.toggle_reshuffle()))
                .event(clone!(state => move |_: EditBank| state.editor.go_jig(JigEditRoute::QuestionBank)))
                .event(clone!(state => move |_: OpenActivity| state.open_first_activity()))
                .event(clone!(state => move |_: SettingsDone| state.editor.open_sidebar()))
                .event(clone!(state => move |_: ChangeLook| {
                    state.picked.set(state.editor.asset.as_jig().theme.get());
                    state.picker.set(true);
                }))
            }))
            .child_signal(state.picker.signal().map(clone!(state => move |open| open.then(|| state.render_picker()))))
        })
    }
}
