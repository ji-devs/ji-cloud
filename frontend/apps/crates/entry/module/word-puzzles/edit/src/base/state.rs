use components::{
    backgrounds::{callbacks::Callbacks as BackgroundsCallbacks, state::Backgrounds},
    image::tag::ImageTag,
    module::{_common::edit::prelude::*, _groups::design::edit::design_ext::DesignExt},
};
use dominator::clone;
use futures_signals::{
    map_ref,
    signal::{Mutable, ReadOnlyMutable, Signal},
};
use shared::domain::{
    asset::{Asset, AssetId},
    jig::assess_review::bodies,
    module::{
        body::{
            word_puzzles::{
                validate_word_list, word_errors, CrosswordLayout, Mode, ModuleData as RawData,
                PlaySettings, Step, Topic, WordItem, WordSearchLayout, MIN_CROSSWORD_ENTRIES,
                MIN_WORDS,
            },
            BodyExt, ModuleAssist,
        },
        ModuleId, ModuleKind,
    },
};
use std::{cell::RefCell, collections::HashSet, rc::Rc};
use utils::prelude::*;
use uuid::Uuid;

/// The Crossword sidebar tabs
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContentTab {
    Words,
    Clues,
}

/// What the panel under the list edits for the selected word or clue
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Panel {
    WordSound,
    WordPicture,
    ClueSound,
    CluePicture,
}

/// The state of word suggestions
#[derive(Clone, Debug, PartialEq)]
pub enum SuggestState {
    Idle,
    /// waiting for words for this topic
    Loading(String),
    /// N words were just suggested for a topic, ages label
    Suggested {
        count: usize,
        topic: String,
        age: &'static str,
    },
    Error,
    RateLimited,
}

/// The content the Continue check reads.
#[derive(Clone)]
pub struct ContentRefs {
    pub words: Mutable<Vec<WordItem>>,
    pub topic: Mutable<Topic>,
    pub mode: Mutable<Mode>,
    pub word_search: Mutable<Option<WordSearchLayout>>,
    pub crossword: Mutable<Option<CrosswordLayout>>,
    pub assess_review: bool,
}

impl ContentRefs {
    /// Valid words and a layout for the mode that covers them (≥ 4 placed in a crossword).
    /// In an Assess & Review JIG each play builds its own grid, so valid words are enough.
    pub fn ready(&self) -> bool {
        let words = self.words.lock_ref();
        let language = self.topic.lock_ref().language;
        let mode = self.mode.get();
        if self.assess_review {
            return words.len() >= MIN_WORDS
                && word_errors(words.iter().map(|w| w.text.as_str()), language, mode)
                    .iter()
                    .all(Option::is_none);
        }
        if validate_word_list(&words, language, mode).is_err() {
            return false;
        }
        match mode {
            Mode::WordSearch => self
                .word_search
                .lock_ref()
                .as_ref()
                .map_or(false, |l| l.matches(&words, language)),
            Mode::Crossword => self.crossword.lock_ref().as_ref().map_or(false, |l| {
                l.matches(&words, language) && l.entries.len() >= MIN_CROSSWORD_ENTRIES
            }),
        }
    }
}

pub struct Base {
    pub history: Rc<HistoryStateImpl<RawData>>,
    pub step: ReadOnlyMutable<Step>,
    pub step_mut: Mutable<Step>,
    pub theme_id: Mutable<ThemeId>,
    pub instructions: Mutable<ModuleAssist>,
    pub asset_id: AssetId,
    pub module_id: ModuleId,
    pub backgrounds: Rc<Backgrounds>,

    /// Assess & Review JIG: the words come from the JIG's question bank (read-only here), no
    /// layout is saved, and `word_search` / `crossword` hold an in-memory sample only
    pub assess_review: bool,
    /// Assess & Review: how many words each play deals (clamped into the stepper range)
    pub per_play: Mutable<u32>,
    /// Assess & Review: the mode the AI picked at build
    pub ai_mode: Option<Mode>,

    // content
    pub mode: Mutable<Mode>,
    pub topic: Mutable<Topic>,
    pub words: Mutable<Vec<WordItem>>,
    pub word_search: Mutable<Option<WordSearchLayout>>,
    pub crossword: Mutable<Option<CrosswordLayout>>,
    pub play_settings: Mutable<PlaySettings>,

    // editor only
    /// "Number of words" for the next topic suggestion or New list (6, 8, 10, 12)
    pub count: Mutable<u8>,
    pub tab: Mutable<ContentTab>,
    pub selected: Mutable<Option<usize>>,
    pub panel: Mutable<Option<Panel>>,
    pub suggest: Mutable<SuggestState>,
    /// the purple note was closed or a row edited: "Suggest more words" shows instead
    pub note_closed: Mutable<bool>,
    /// whether suggestions are configured: false until the probe on open answers, and after a
    /// 501. While false every suggestion control is hidden.
    pub suggestions_available: Mutable<bool>,
    /// words waiting for a suggested clue
    pub clue_loading: Mutable<HashSet<Uuid>>,
    /// clue suggestions already asked for (word id and text), so a word isn't asked twice
    pub clue_requested: RefCell<HashSet<(Uuid, String)>>,
    pub clue_error: Mutable<Option<&'static str>>,
    /// a topic, age or language change that waits for the Replace prompt
    pub pending: Mutable<Option<Topic>>,
}

impl Base {
    pub async fn new(init_args: BaseInitFromRawArgs<RawData, Mode, Step>) -> Rc<Self> {
        let BaseInitFromRawArgs {
            raw,
            asset,
            asset_id,
            theme_id,
            module_id,
            history,
            step,
            ..
        } = init_args;

        let per_play = bodies::clamped_questions_per_play(&raw.as_body()).unwrap_or_default();
        let content = raw.content.unwrap_ji();
        let base_content = content.base;
        let assess_review = content.assess_review.is_some()
            || matches!(&asset, Asset::Jig(jig) if jig.jig_data.assess_review.is_some());
        let ai_mode = content.assess_review.as_ref().and_then(|s| s.ai_mode);

        let backgrounds = Rc::new(Backgrounds::from_raw(
            &base_content.backgrounds,
            theme_id.read_only(),
            BackgroundsCallbacks::new(Some(clone!(history => move |raw_bgs| {
                history.push_modify(|raw| {
                    if let Some(content) = &mut raw.content {
                        content.base.backgrounds = raw_bgs;
                    }
                });
            }))),
        ));

        let has_words = !content.words.is_empty();
        let base = Rc::new(Self {
            history,
            step: step.read_only(),
            step_mut: step,
            theme_id,
            instructions: Mutable::new(base_content.instructions),
            asset_id,
            module_id,
            backgrounds,
            assess_review,
            per_play: Mutable::new(per_play),
            ai_mode,
            mode: Mutable::new(content.mode),
            topic: Mutable::new(content.topic),
            words: Mutable::new(content.words),
            word_search: Mutable::new(content.word_search),
            crossword: Mutable::new(content.crossword),
            play_settings: Mutable::new(content.play_settings),
            count: Mutable::new(8),
            tab: Mutable::new(ContentTab::Words),
            selected: Mutable::new(None),
            panel: Mutable::new(None),
            suggest: Mutable::new(SuggestState::Idle),
            note_closed: Mutable::new(has_words),
            suggestions_available: Mutable::new(false),
            clue_loading: Mutable::new(HashSet::new()),
            clue_requested: RefCell::new(HashSet::new()),
            clue_error: Mutable::new(None),
            pending: Mutable::new(None),
        });

        base
    }

    pub fn content_refs(&self) -> ContentRefs {
        ContentRefs {
            words: self.words.clone(),
            topic: self.topic.clone(),
            mode: self.mode.clone(),
            word_search: self.word_search.clone(),
            crossword: self.crossword.clone(),
            assess_review: self.assess_review,
        }
    }

    /// Assess & Review: the stepper range for questions per play (min, max, step)
    pub fn per_play_range(&self) -> (u32, u32, u32) {
        bodies::per_play_range(ModuleKind::WordPuzzles, self.words.lock_ref().len())
    }
}

impl BaseExt<Step> for Base {
    type CanContinueSignal = impl Signal<Item = bool>;

    fn allowed_step_change(&self, _from: Step, _to: Step) -> bool {
        true
    }

    fn hides_step_help(&self, step: Step) -> bool {
        // the Content tip is about typing a topic: an Assess & Review puzzle has none
        self.assess_review && step == Step::One
    }

    fn can_continue_next(&self) -> Self::CanContinueSignal {
        let refs = self.content_refs();
        map_ref! {
            let step = self.step.signal(),
            let _words = self.words.signal_ref(|_| ()),
            let _ws = self.word_search.signal_ref(|_| ()),
            let _cw = self.crossword.signal_ref(|_| ()),
            let _topic = self.topic.signal_ref(|_| ()),
            let _mode = self.mode.signal() => move {
                match step {
                    Step::One => refs.ready(),
                    _ => true,
                }
            }
        }
    }

    fn continue_next(&self) -> bool {
        false
    }

    fn get_asset_id(&self) -> AssetId {
        self.asset_id
    }

    fn get_module_id(&self) -> ModuleId {
        self.module_id
    }
}

impl DesignExt<Mode> for Base {
    fn get_backgrounds(&self) -> Rc<Backgrounds> {
        Rc::clone(&self.backgrounds)
    }

    fn get_theme(&self) -> Mutable<ThemeId> {
        self.theme_id.clone()
    }

    fn set_theme(&self, theme: ThemeId) {
        self.theme_id.set(theme);
        self.history.push_modify(|raw| {
            raw.set_theme(theme);
        });
    }

    fn get_image_tag_priorities(&self) -> Option<Vec<ImageTag>> {
        None
    }
}
