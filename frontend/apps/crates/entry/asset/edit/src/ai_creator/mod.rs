//! AI Creator (AR0–AR6): a chat that collects an Assess & Review brief, then builds the JIG.
//! The editor shows it in a panel (`edit::ai_panel`).
//!
//! The server is stateless: every turn sends the brief and history, and the server answers
//! with the next step. Each step has a fixed line and widgets here (§7.4); the AI's own
//! `assistant_text`, when there is one, replaces the line. The debug route answers turns
//! locally with the same step rule ([`ChatStep::for_brief`]).

mod actions;
pub mod building;
mod dom;
mod mock;

use std::{
    cell::{Cell, RefCell},
    collections::HashMap,
    rc::Rc,
};

use dominator::Dom;
use futures_signals::{signal::Mutable, signal_vec::MutableVec};
use shared::domain::{
    ai_creator::{AiCreatorJobId, ChatMessage, ChatStep, SuggestionsResponse},
    jig::{
        assess_review::{AssessReviewBrief, BriefField},
        JigId,
    },
    meta::AgeRangeId,
    module::{body::ThemeId, ModuleKind},
};
use uuid::Uuid;

/// What an AI message shows under its text
#[derive(Clone, Debug, PartialEq)]
pub enum Widget {
    /// AR0 type cards
    TypeCards,
    /// AR1 holiday and parsha cards, and their chips
    Suggestions,
    /// AR1 age group chips
    AgeChips,
    /// AR2 upload card
    Upload,
    /// AR3 count chips
    CountChips,
    /// AR4 activity tiles
    Activities,
    /// AR5 plan card (not interactive)
    Plan,
    /// AR5 "Ready to build?" chips
    ReadyChips,
    /// ARX1 chips
    ShortLesson {
        /// Recommended count
        n: u8,
    },
    /// ARX2/ARX3/unsupported chips
    SourceProblem(SourceProblem),
    /// "Try again" after an error
    Retry,
    /// Quick replies the AI suggested with its own words; each sends its label as typed text
    ModelChips(Vec<String>),
}

/// Why a source couldn't be used
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SourceProblem {
    /// ARX2
    TooLarge,
    /// ARX3
    Unreadable,
    /// ARX3, a link
    UnreadableLink,
    /// Not PDF, text or a page
    Unsupported,
}

/// One item of the chat
#[derive(Clone, Debug)]
pub enum EntryKind {
    /// A date line
    Divider(String),
    /// The AI
    Ai {
        /// The text
        text: String,
        /// The widget
        widget: Option<Widget>,
    },
    /// The teacher
    User {
        /// The text (may be empty when only a file is shown)
        text: String,
        /// A file chip: name and the error, if any
        file: Option<(String, Option<String>)>,
    },
}

/// A chat item with an id
#[derive(Debug)]
pub struct Entry {
    /// Its id (increasing)
    pub id: usize,
    /// What it is
    pub kind: EntryKind,
}

/// Where a source is
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SourceStatus {
    /// Sending
    Uploading,
    /// The server is reading it
    Reading,
    /// Ready
    Read,
    /// Failed
    Error,
}

/// A source the teacher added
#[derive(Debug)]
pub struct Source {
    /// The name
    pub name: String,
    /// Pages or host
    pub meta: Mutable<String>,
    /// Status
    pub status: Mutable<SourceStatus>,
    /// The error text
    pub error: Mutable<String>,
    /// Its id once read
    pub id: Cell<Option<Uuid>>,
    /// Pages, for a PDF
    pub pages: Cell<Option<u32>>,
    /// PDF bytes (for the 10 MB total)
    pub pdf_bytes: usize,
    /// The summary kind
    pub kind: shared::domain::jig::assess_review::SourceKind,
}

/// The AI Creator chat
pub struct AiCreator {
    /// Debug route: no API calls
    pub debug: bool,
    /// The JIG to build in; `None` until the first answer creates it
    pub jig_id: Cell<Option<JigId>>,
    /// The build that started, and its JIG
    pub started: Mutable<Option<(JigId, AiCreatorJobId)>>,
    /// The greeting was said (the chat may be shown more than once)
    greeted: Cell<bool>,
    /// The brief
    pub brief: Mutable<AssessReviewBrief>,
    /// Where each brief value came from (`chosen`, `suggested`, `from chat`, `uploaded`, `default`)
    pub tags: Mutable<HashMap<&'static str, &'static str>>,
    /// The chat
    pub entries: MutableVec<Rc<Entry>>,
    next_id: Cell<usize>,
    /// The entry whose widget is live
    pub active: Mutable<usize>,
    /// History for the API
    pub history: RefCell<Vec<ChatMessage>>,
    /// The current step
    pub step: Mutable<ChatStep>,
    /// A turn is in progress
    pub pending: Mutable<bool>,
    /// The required fields still missing
    pub missing: Mutable<Vec<BriefField>>,
    /// The theme AR5 shows
    pub theme_preview: Mutable<Option<ThemeId>>,
    /// AR1 suggestions
    pub suggestions: Mutable<Option<SuggestionsResponse>>,
    /// Age ranges (metadata)
    pub age_ranges: Mutable<Vec<(AgeRangeId, String)>>,
    /// Sources added
    pub sources: MutableVec<Rc<Source>>,
    /// AR4 ticked tiles
    pub tiles: Mutable<Vec<ModuleKind>>,
    /// A build is starting
    pub building: Mutable<bool>,
    /// A file is dragged over the upload card
    pub dragging: Mutable<bool>,
    /// The last turn, for "Try again": (text, typed)
    pub last_turn: RefCell<Option<(String, bool)>>,
    /// The teacher's first name
    pub given_name: String,
}

thread_local! {
    /// The chat of the JIG last worked on
    static KEPT: RefCell<Option<Rc<AiCreator>>> = const { RefCell::new(None) };
}

impl AiCreator {
    /// The chat the teacher left in this JIG
    pub fn kept(jig_id: JigId) -> Option<Rc<Self>> {
        KEPT.with(|kept| kept.borrow().clone())
            .filter(|chat| chat.jig_id.get() == Some(jig_id))
    }

    /// A new chat for an empty JIG
    pub fn for_jig(jig_id: JigId) -> Rc<Self> {
        let chat = Self::new(false, Some(jig_id));
        chat.keep();
        chat
    }

    /// Keep this chat, so that closing its panel or moving to its JIG's editor doesn't lose it
    fn keep(self: &Rc<Self>) {
        KEPT.with(|kept| *kept.borrow_mut() = Some(Rc::clone(self)));
    }

    /// Its build started (or it's to start over): the next chat is a new one
    pub fn forget() {
        KEPT.with(|kept| *kept.borrow_mut() = None);
    }

    /// A new chat; `debug` answers locally
    pub fn new(debug: bool, jig_id: Option<JigId>) -> Rc<Self> {
        let given_name =
            utils::init::user::with_user(|user| user.given_name.clone()).unwrap_or_default();
        Rc::new(Self {
            debug,
            jig_id: Cell::new(jig_id),
            started: Mutable::new(None),
            greeted: Cell::new(false),
            brief: Mutable::new(AssessReviewBrief::default()),
            tags: Mutable::new(HashMap::new()),
            entries: MutableVec::new(),
            next_id: Cell::new(0),
            active: Mutable::new(usize::MAX),
            history: RefCell::new(Vec::new()),
            step: Mutable::new(ChatStep::Type),
            pending: Mutable::new(false),
            missing: Mutable::new(AssessReviewBrief::default().missing()),
            theme_preview: Mutable::new(None),
            suggestions: Mutable::new(None),
            age_ranges: Mutable::new(Vec::new()),
            sources: MutableVec::new(),
            tiles: Mutable::new(Vec::new()),
            building: Mutable::new(false),
            dragging: Mutable::new(false),
            last_turn: RefCell::new(None),
            given_name,
        })
    }

    /// The chat and the brief, for the panel's slots
    pub fn render(self: Rc<Self>, on_close: impl Fn() + 'static) -> Vec<Dom> {
        dom::render(self, on_close)
    }
}

/// The activities offered (Word Puzzles only where it's enabled)
pub fn offered_activities() -> Vec<ModuleKind> {
    let word_puzzles = utils::prelude::SETTINGS
        .get()
        .map_or(true, |s| s.remote_target.word_puzzles_enabled());
    shared::domain::jig::assess_review::ACTIVITY_KINDS
        .into_iter()
        .filter(|kind| *kind != ModuleKind::WordPuzzles || word_puzzles)
        .collect()
}

/// The activities ticked at first in AR4
pub fn default_activities() -> Vec<ModuleKind> {
    offered_activities()
        .into_iter()
        .filter(|kind| *kind != ModuleKind::Flashcards)
        .collect()
}

/// The name of an activity in the AI Creator
pub fn activity_label(kind: ModuleKind) -> &'static str {
    match kind {
        ModuleKind::CardQuiz => "Multiple Choice",
        ModuleKind::Matching => "Matching",
        ModuleKind::Memory => "Memory Game",
        ModuleKind::WordPuzzles => "Word Puzzles",
        ModuleKind::Flashcards => "Flashcards",
        _ => kind.as_str(),
    }
}
