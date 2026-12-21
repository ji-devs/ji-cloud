use super::{
    footer::state::Footer, header::state::Header, main::state::Main, overlay::state::Overlay,
    sidebar::state::Sidebar, state::*,
};
use components::module::_common::edit::prelude::*;
use shared::domain::{
    jig::assess_review::bodies,
    module::{
        body::{
            word_puzzles::{
                default_instructions, word_errors, Content, Directions, GridSize, Mode,
                ModuleData as RawData, Origin, PlaySettings, Step, Topic, WordItem, WordLanguage,
                WordPuzzlesBankSettings, MAX_CLUE_CHARS, MAX_WORDS,
            },
            Audio, Image,
        },
        ModuleKind,
    },
};
use std::rc::Rc;
use uuid::Uuid;
use word_puzzles_common::{
    bank_play::{self, BankLayout},
    crossword,
    word_search::{self, GridWord},
};

pub async fn init_from_raw(
    init_args: BaseInitFromRawArgs<RawData, Mode, Step>,
) -> BaseInit<Step, Base, Main, Sidebar, Header, Footer, Overlay> {
    let force_step = {
        if init_args.source == InitSource::ForceRaw {
            crate::debug::settings().step
        } else {
            None
        }
    };

    let from_debug = init_args.source == InitSource::ForceRaw;
    // an undo or redo re-inits from history: don't add entries to it
    let from_history = init_args.source == InitSource::History;
    let base = Base::new(init_args).await;
    // ?fresh=1 on the debug route: the moment after words were suggested
    if from_debug && crate::debug::query_param("fresh").is_some() {
        let topic = base.topic.get_cloned();
        base.suggest.set(SuggestState::Suggested {
            count: base.words.lock_ref().len(),
            topic: topic.text,
            age: topic.age.range_label(),
        });
        base.note_closed.set(false);
    }
    if base.assess_review {
        // the sample grid is never saved: build it on every init (undo and redo included)
        base.regenerate(false, false);
        if !from_history {
            base.sync_default_instructions(None);
        }
    } else {
        if !from_history {
            base.ensure_layouts();
            base.sync_default_instructions(None);
        }
        // clue suggestions start once the probe says suggestions work
        base.probe_suggestions();
    }

    BaseInit {
        force_step,
        force_theme: None,
        base: base.clone(),
        main: Rc::new(Main::new(base.clone())),
        sidebar: Rc::new(Sidebar::new(base.clone())),
        header: Rc::new(Header::new()),
        footer: Rc::new(Footer::new()),
        overlay: Rc::new(Overlay::new(base)),
    }
}

/// A new random seed
pub fn random_seed() -> u32 {
    (js_sys::Math::random() * u32::MAX as f64) as u32
}

impl Base {
    /// Save the content into the module body (with undo history).
    /// In an Assess & Review JIG no layout is saved: each play builds its own.
    pub fn save(&self) {
        let mode = self.mode.get();
        let topic = self.topic.get_cloned();
        let words = self.words.get_cloned();
        let (word_search, crossword) = if self.assess_review {
            (None, None)
        } else {
            (self.word_search.get_cloned(), self.crossword.get_cloned())
        };
        let play_settings = self.play_settings.get_cloned();
        self.history.push_modify(move |raw| {
            if let Some(content) = &mut raw.content {
                content.mode = mode;
                content.topic = topic;
                content.words = words;
                content.word_search = word_search;
                content.crossword = crossword;
                content.play_settings = play_settings;
            }
        });
    }

    pub fn language(&self) -> WordLanguage {
        self.topic.lock_ref().language
    }

    /// Whether every word is usable in a mode (ignoring how many there are)
    fn words_fit(&self, mode: Mode) -> bool {
        let words = self.words.lock_ref();
        !words.is_empty()
            && word_errors(words.iter().map(|w| w.text.as_str()), self.language(), mode)
                .iter()
                .all(Option::is_none)
    }

    /// Rebuild the layouts from the words. Each keeps its seed unless asked for a new one;
    /// a layout whose words don't all fit its mode is cleared.
    ///
    /// In an Assess & Review JIG this builds the in-memory sample instead (see
    /// [`Self::regenerate_sample`]).
    pub fn regenerate(&self, new_word_search_seed: bool, new_crossword_seed: bool) {
        if self.assess_review {
            self.regenerate_sample();
            return;
        }
        let language = self.language();
        let grid_words = GridWord::from_items(&self.words.lock_ref(), language);

        let word_search = if self.words_fit(Mode::WordSearch) {
            let previous = self.word_search.get_cloned();
            let seed = match (&previous, new_word_search_seed) {
                (Some(layout), false) => layout.seed,
                _ => random_seed(),
            };
            let grid_size = previous.map_or(GridSize::Auto, |l| l.grid_size);
            word_search::generate(
                &grid_words,
                grid_size,
                &self.play_settings.lock_ref().directions,
                language,
                seed,
            )
        } else {
            None
        };
        self.word_search.set(word_search);

        let crossword = if self.words_fit(Mode::Crossword) {
            let seed = match (self.crossword.lock_ref().as_ref(), new_crossword_seed) {
                (Some(layout), false) => layout.seed,
                _ => random_seed(),
            };
            Some(crossword::generate(&grid_words, seed))
        } else {
            None
        };
        self.crossword.set(crossword);
        self.fetch_missing_clues();
    }

    /// Assess & Review: the example the editor shows, built the way a play builds its grid
    /// (the first questions-per-play words, seed 1, auto grid size). A crossword that places
    /// too few words shows as a word search, as it would play. Never saved.
    fn regenerate_sample(&self) {
        let content = Content {
            mode: self.mode.get(),
            topic: self.topic.get_cloned(),
            words: self.words.get_cloned(),
            play_settings: self.play_settings.get_cloned(),
            assess_review: Some(WordPuzzlesBankSettings {
                questions_per_play: self.per_play.get().min(u8::MAX as u32) as u8,
                ai_mode: self.ai_mode,
            }),
            ..Content::default()
        };
        let (word_search, crossword) = match bank_play::for_content(&content, None) {
            Some(play) => match play.layout {
                BankLayout::WordSearch(layout) => (Some(layout), None),
                BankLayout::Crossword(layout) => (None, Some(layout)),
            },
            None => (None, None),
        };
        self.word_search.set(word_search);
        self.crossword.set(crossword);
    }

    /// Assess & Review: the questions-per-play stepper (clamped into its range)
    pub fn set_per_play(&self, value: u32) {
        let value =
            bodies::clamp_per_play(ModuleKind::WordPuzzles, value, self.words.lock_ref().len());
        if self.per_play.replace(value) == value {
            return;
        }
        self.regenerate(false, false);
        let ai_mode = self.ai_mode;
        self.history.push_modify(move |raw| {
            if let Some(content) = &mut raw.content {
                content
                    .assess_review
                    .get_or_insert(WordPuzzlesBankSettings {
                        questions_per_play: 0,
                        ai_mode,
                    })
                    .questions_per_play = value.min(u8::MAX as u32) as u8;
            }
        });
    }

    /// Generate any layout that's missing or out of date (on load and on mode switch).
    /// Not in an Assess & Review JIG, which saves no layout.
    pub fn ensure_layouts(&self) {
        if self.assess_review {
            return;
        }
        let words = self.words.lock_ref().clone();
        let language = self.language();
        let ws_stale = self
            .word_search
            .lock_ref()
            .as_ref()
            .map_or(true, |l| !l.matches(&words, language));
        let cw_stale = self
            .crossword
            .lock_ref()
            .as_ref()
            .map_or(true, |l| !l.matches(&words, language));
        if (ws_stale && self.words_fit(Mode::WordSearch))
            || (cw_stale && self.words_fit(Mode::Crossword))
        {
            self.regenerate(false, false);
            self.save();
        }
    }

    /// Shuffle grid (word search) or Rearrange (crossword): a new seed.
    pub fn shuffle(&self) {
        if self.assess_review {
            return;
        }
        match self.mode.get() {
            Mode::WordSearch => self.regenerate(true, false),
            Mode::Crossword => self.regenerate(false, true),
        }
        self.save();
    }

    pub fn set_grid_size(&self, grid_size: GridSize) {
        if self.assess_review {
            return;
        }
        if let Some(layout) = self.word_search.lock_mut().as_mut() {
            layout.grid_size = grid_size;
        }
        if self.word_search.lock_ref().is_none() {
            return;
        }
        self.regenerate(false, false);
        self.save();
    }

    /// Switch the game. Words and settings stay; the other layout is generated if missing.
    pub fn set_mode(&self, mode: Mode) {
        if self.mode.get() == mode {
            return;
        }
        let old_default = self.default_instructions();
        self.mode.set(mode);
        self.tab.set(ContentTab::Words);
        self.panel.set(None);
        if self.assess_review {
            self.regenerate(false, false);
        } else {
            self.ensure_layouts();
        }
        self.save();
        self.sync_default_instructions(Some(old_default));
        self.fetch_missing_clues();
    }

    // ---- words ----

    /// Live typing in a row: shown and validated, saved on commit.
    pub fn word_input(&self, index: usize, text: String) {
        if let Some(word) = self.words.lock_mut().get_mut(index) {
            word.text = text;
        }
        self.note_closed.set_neq(true);
    }

    /// A row was committed (blur or Enter): an edited suggestion becomes the teacher's.
    pub fn word_commit(&self, index: usize, text: String) {
        let text = text.trim().to_string();
        let changed = {
            let mut words = self.words.lock_mut();
            match words.get_mut(index) {
                Some(word) => {
                    let original = self.original_text(word.id);
                    if original.as_deref() != Some(text.as_str()) {
                        word.origin = Origin::Teacher;
                        // a new word needs a new clue
                        if word.clue.origin == Origin::Suggested {
                            word.clue.text.clear();
                        }
                    }
                    word.text = text;
                    true
                }
                None => false,
            }
        };
        if changed {
            self.regenerate(false, false);
            self.save();
        }
    }

    /// The saved text of a word (before live edits)
    fn original_text(&self, id: Uuid) -> Option<String> {
        self.history
            .get_current()
            .content
            .as_ref()
            .and_then(|c| c.word(id).map(|w| w.text.clone()))
    }

    pub fn add_word(&self) {
        if self.words.lock_ref().len() >= MAX_WORDS {
            return;
        }
        self.words
            .lock_mut()
            .push(WordItem::new(Uuid::new_v4(), "", Origin::Teacher));
        self.selected.set(Some(self.words.lock_ref().len() - 1));
        self.panel.set(None);
        self.save();
    }

    pub fn remove_word(&self, index: usize) {
        {
            let mut words = self.words.lock_mut();
            if index >= words.len() {
                return;
            }
            words.remove(index);
        }
        match self.selected.get() {
            Some(s) if s == index => {
                self.selected.set(None);
                self.panel.set(None);
            }
            Some(s) if s > index => self.selected.set(Some(s - 1)),
            _ => {}
        }
        self.regenerate(false, false);
        self.save();
    }

    pub fn select(&self, index: usize, panel: Option<Panel>) {
        self.selected.set_neq(Some(index));
        if panel.is_some() || self.panel.get().is_some() {
            self.panel.set_neq(panel.or(Some(Panel::WordSound)));
        }
    }

    fn update_word(&self, index: usize, f: impl FnOnce(&mut WordItem)) {
        if let Some(word) = self.words.lock_mut().get_mut(index) {
            f(word);
        }
        self.save();
    }

    pub fn set_word_image(&self, index: usize, image: Option<Image>) {
        self.update_word(index, |w| w.image = image);
    }

    pub fn set_word_audio(&self, index: usize, audio: Option<Audio>) {
        self.update_word(index, |w| w.audio = audio);
    }

    pub fn set_clue_image(&self, index: usize, image: Option<Image>) {
        self.update_word(index, |w| w.clue.image = image);
    }

    pub fn set_clue_audio(&self, index: usize, audio: Option<Audio>) {
        self.update_word(index, |w| w.clue.audio = audio);
    }

    pub fn clue_input(&self, index: usize, text: String) {
        if let Some(word) = self.words.lock_mut().get_mut(index) {
            word.clue.text = text.chars().take(MAX_CLUE_CHARS).collect();
        }
    }

    /// An edited clue is the teacher's (green "Edited")
    pub fn clue_commit(&self, index: usize, text: String) {
        let text: String = text.trim().chars().take(MAX_CLUE_CHARS).collect();
        self.update_word(index, |w| {
            if w.clue.text != text || w.clue.origin == Origin::Suggested {
                w.clue.origin = Origin::Teacher;
            }
            w.clue.text = text;
        });
    }

    // ---- topic and instructions ----

    pub fn default_instructions(&self) -> String {
        let topic = self.topic.lock_ref();
        default_instructions(self.mode.get(), &topic.text, topic.language)
    }

    /// Keep the instructions at the default for the topic until the teacher writes their own:
    /// they follow when they are empty or still the previous default.
    pub fn sync_default_instructions(&self, old_default: Option<String>) {
        if self.topic.lock_ref().text.trim().is_empty() {
            return;
        }
        let current = self.instructions.lock_ref().text.clone();
        let follow = match &current {
            None => true,
            Some(text) => text.trim().is_empty() || Some(text) == old_default.as_ref(),
        };
        let new_default = self.default_instructions();
        if follow && current.as_deref() != Some(new_default.as_str()) {
            let mut instructions = self.instructions.get_cloned();
            instructions.text = Some(new_default);
            self.instructions.set(instructions.clone());
            self.history.push_modify(move |raw| {
                if let Some(content) = &mut raw.content {
                    content.base.instructions = instructions;
                }
            });
        }
    }

    /// Store a topic (text, age, language); the instructions follow.
    pub fn set_topic(&self, topic: Topic) {
        let old_default = self.default_instructions();
        self.topic.set(topic);
        self.save();
        self.sync_default_instructions(Some(old_default));
    }

    // ---- settings ----

    pub fn update_settings(&self, f: impl FnOnce(&mut PlaySettings)) {
        let before = self.play_settings.lock_ref().directions;
        let mut settings = self.play_settings.get_cloned();
        f(&mut settings);
        let directions_changed: bool = settings.directions != before;
        self.play_settings.set(settings);
        if directions_changed {
            self.regenerate(false, false);
        }
        self.save();
    }

    pub fn set_directions(&self, f: impl FnOnce(&mut Directions)) {
        self.update_settings(|s| {
            let mut directions = s.directions;
            f(&mut directions);
            // at least one of across, down and diagonal stays on
            if directions.across || directions.down || directions.diagonal {
                s.directions = directions;
            }
        });
    }

    pub fn go_to_preview(&self) {
        self.step_mut.set(Step::Four);
    }
}
