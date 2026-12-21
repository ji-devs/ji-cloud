use components::{
    audio::mixer::{AudioPath, AUDIO_MIXER},
    module::_common::play::prelude::*,
};
use futures_signals::signal::{Mutable, ReadOnlyMutable};
use shared::domain::{
    jig::{
        codes::{JigPlaySessionModule, JigPlaySessionWordPuzzles, JigPlaySessionWordResult},
        player::{ModuleConfig, PlayerNavigationHandler},
    },
    module::{
        body::{
            _groups::design::Backgrounds,
            word_puzzles::{
                default_instructions, Mode, ModuleData as RawData, PlaySettings, Step, Timer,
                WordItem, WordLanguage, WordSearchLayout, MAX_COUNTDOWN_SECONDS,
                MIN_COUNTDOWN_SECONDS,
            },
            Audio, ModuleAssist, ModuleAssistType,
        },
        ModuleId, StableModuleId,
    },
};
use std::{cell::Cell, rc::Rc};
use utils::prelude::*;
use uuid::Uuid;
use word_puzzles_common::{
    bank_play::{self, BankLayout},
    crossword::Board,
    scoring::{is_better, points},
    strings::{player_strings, PlayerStrings},
};

use super::game::state::Game;

/// The best finished attempt of this module visit.
#[derive(Clone, Debug, PartialEq)]
pub struct Best {
    pub score: u8,
    pub found: u8,
    pub hints: u8,
    /// Each counted word: found, and with a hint
    pub words: Vec<JigPlaySessionWordResult>,
}

pub struct Base {
    pub module_id: ModuleId,
    pub stable_module_id: StableModuleId,
    pub theme_id: ThemeId,
    pub backgrounds: Backgrounds,
    pub instructions: ModuleAssist,
    /// The banner: the instructions text, or the default for the topic
    pub banner: String,
    pub feedback: ModuleAssist,
    pub feedback_signal: Mutable<Option<ModuleAssist>>,
    pub module_phase: Mutable<ModulePlayPhase>,
    pub init_source: InitSource,
    pub mode: Mode,
    pub language: WordLanguage,
    pub strings: &'static PlayerStrings,
    pub settings: PlaySettings,
    pub words: Vec<WordItem>,
    pub word_search: Option<WordSearchLayout>,
    pub board: Option<Rc<Board>>,
    /// Words that count: all words in a word search, placed entries in a crossword
    pub total: usize,
    pub best: Mutable<Option<Best>>,
    /// The score was reported to the jig player (once per visit)
    pub reported: Cell<bool>,
    /// No attempt has found a word yet: the drag tip shows
    pub first_play: Cell<bool>,
    pub game: Mutable<Option<Rc<Game>>>,
    /// The word whose sound is playing, for the speaker buttons
    pub playing: Mutable<Option<Uuid>>,
}

impl Base {
    pub async fn new(init_args: InitFromRawArgs<RawData, Mode, Step>) -> Rc<Self> {
        let InitFromRawArgs {
            module_id,
            stable_module_id,
            raw,
            theme_id,
            source: init_source,
            ..
        } = init_args;

        let content = raw.content.unwrap_ji();
        let language = content.topic.language;
        let mut settings = content.play_settings.clone();
        // trust nothing stored: clamp the countdown to 1–10 minutes
        if let Timer::CountDown { seconds } = &mut settings.timer {
            *seconds = (*seconds).clamp(MIN_COUNTDOWN_SECONDS, MAX_COUNTDOWN_SECONDS);
        }

        let complete = content.is_complete();
        let mut mode = content.mode;
        let mut words = content.words.clone();
        let (word_search, board, total) = if content.assess_review.is_some() {
            // Assess & Review JIGs: the words dealt to this play, and a grid made for them
            let deal = utils::iframe::AssessReviewDeal::from_url();
            let ids: Vec<Uuid> = deal
                .as_ref()
                .map(|d| d.question_ids.iter().map(|id| id.0).collect())
                .unwrap_or_default();
            let play =
                bank_play::for_content(&content, deal.as_ref().map(|d| (&ids[..], d.seed_u32())));
            match play {
                Some(play) => {
                    mode = play.mode;
                    words = play.words;
                    match play.layout {
                        BankLayout::WordSearch(layout) => {
                            let total = words.len();
                            (Some(layout), None, total)
                        }
                        BankLayout::Crossword(layout) => {
                            let board = Board::new(&layout, &words, language).map(Rc::new);
                            let total = board.as_ref().map_or(0, |b| b.entries.len());
                            (None, board, total)
                        }
                    }
                }
                None => (None, None, 0),
            }
        } else {
            match content.mode {
                Mode::WordSearch => {
                    let layout = content.word_search.clone().filter(|_| complete);
                    let total = layout.as_ref().map_or(0, |_| content.words.len());
                    (layout, None, total)
                }
                Mode::Crossword => {
                    let board = content
                        .crossword
                        .as_ref()
                        .filter(|_| complete)
                        .and_then(|layout| Board::new(layout, &content.words, language))
                        .map(Rc::new);
                    let total = board.as_ref().map_or(0, |b| b.entries.len());
                    (None, board, total)
                }
            }
        };

        let banner = content
            .base
            .instructions
            .text
            .clone()
            .filter(|text| !text.trim().is_empty() && mode == content.mode)
            // a crossword played as a word search gets the word search line
            .unwrap_or_else(|| default_instructions(mode, &content.topic.text, language));

        let base = Rc::new(Self {
            module_id,
            stable_module_id,
            theme_id,
            backgrounds: content.base.backgrounds,
            banner,
            instructions: content.base.instructions,
            feedback: content.base.feedback,
            feedback_signal: Mutable::new(None),
            module_phase: init_args.play_phase,
            init_source,
            mode,
            language,
            strings: player_strings(language),
            settings,
            words,
            word_search,
            board,
            total,
            best: Mutable::new(None),
            reported: Cell::new(false),
            first_play: Cell::new(true),
            game: Mutable::new(None),
            playing: Mutable::new(None),
        });

        base.new_game();
        base
    }

    /// A playable puzzle exists
    pub fn is_playable(&self) -> bool {
        self.total > 0
    }

    /// Start an attempt (first play and Play again): same puzzle, fresh state.
    pub fn new_game(self: &Rc<Self>) {
        if self.is_playable() {
            self.game.set(Some(Game::new(self.clone())));
        }
    }

    pub fn word(&self, id: Uuid) -> Option<&WordItem> {
        self.words.iter().find(|w| w.id == id)
    }

    /// The words that count, in order: every word of a word search, the placed entries of a
    /// crossword
    pub fn counted_words(&self) -> Vec<Uuid> {
        match &self.board {
            Some(board) => board.entries.iter().map(|e| e.word_id).collect(),
            None => self.words.iter().map(|w| w.id).collect(),
        }
    }

    /// Record a finished attempt; returns (saved as best, best score now).
    pub fn record_attempt(
        &self,
        score: u8,
        found: u8,
        hints: u8,
        found_ids: &[Uuid],
        hinted_ids: &[Uuid],
    ) -> (bool, u8) {
        let previous = self.best.get_cloned();
        let better = is_better(score, hints, previous.map(|b| (b.score, b.hints)));
        if better {
            let words = self
                .counted_words()
                .into_iter()
                .map(|word_id| JigPlaySessionWordResult {
                    word_id,
                    found: found_ids.contains(&word_id),
                    hinted: hinted_ids.contains(&word_id),
                })
                .collect();
            self.best.set(Some(Best {
                score,
                found,
                hints,
                words,
            }));
        }
        let best = self.best.get_cloned().map_or(score, |b| b.score);
        (better, best)
    }

    /// Done: report the best attempt and the points once, then move on.
    pub fn finish(&self) {
        self.report();
        if self.feedback.has_content() {
            self.feedback_signal.set(Some(self.feedback.clone()));
        } else {
            self.set_play_phase(ModulePlayPhase::Ending(Some(ModuleEnding::Next)));
        }
    }

    /// Send the best attempt (`AddCodeSessionInfo`) and the points (`AddPoints`), once per
    /// module visit. The jig player adds up every report it gets, so this never repeats.
    /// Nothing is sent when no attempt finished (an unplayable module, or leaving early): a
    /// report with no score would count as 0 of 1 in the session.
    pub fn report(&self) {
        if self.best.lock_ref().is_none() {
            return;
        }
        if !self.reported.replace(true) {
            let best = self.best.get_cloned();
            let report = JigPlaySessionWordPuzzles {
                stable_module_id: self.stable_module_id,
                best_score: best.as_ref().map(|b| b.score),
                words_total: self.total.min(u8::MAX as usize) as u8,
                best_words_found: best.as_ref().map_or(0, |b| b.found),
                hints_used_on_best: best.as_ref().map_or(0, |b| b.hints),
                best_words: best.as_ref().map(|b| b.words.clone()).unwrap_or_default(),
            };
            let _ = IframeAction::new(ModuleToJigPlayerMessage::AddCodeSessionInfo(
                JigPlaySessionModule::WordPuzzles(report),
            ))
            .try_post_message_to_player();
            let earned = points(best.as_ref().map_or(0, |b| b.score), self.total);
            if earned > 0 {
                let _ = IframeAction::new(ModuleToJigPlayerMessage::AddPoints(earned))
                    .try_post_message_to_player();
            }
        }
    }

    /// The game runs once playback has started. In the JIG player that is the Playing phase
    /// (PreStart is while the instructions play); in the preview and debug route the framework
    /// stays in PreStart, so that counts too.
    pub fn can_play(&self, phase: &ModulePlayPhase) -> bool {
        match phase {
            ModulePlayPhase::Playing => true,
            ModulePlayPhase::PreStart => !matches!(self.init_source, InitSource::Load),
            _ => false,
        }
    }

    /// Play a sound; `id` marks which speaker shows as playing.
    pub fn play_audio(self: &Rc<Self>, audio: &Audio, id: Option<Uuid>) {
        self.playing.set(id);
        let base = self.clone();
        let path: AudioPath = audio.clone().into();
        AUDIO_MIXER.with(move |mixer| {
            mixer.play_oneshot_on_ended(path, move || {
                if base.playing.get() == id {
                    base.playing.set(None);
                }
            });
        });
    }

    /// The round button: the module's instructions audio
    pub fn play_instructions(self: &Rc<Self>) {
        if let Some(audio) = self.instructions.audio.clone() {
            self.play_audio(&audio, None);
        }
    }
}

impl BaseExt for Base {
    fn module_id(&self) -> ModuleId {
        self.module_id
    }

    fn stable_module_id(&self) -> StableModuleId {
        self.stable_module_id
    }

    fn play_phase(&self) -> Mutable<ModulePlayPhase> {
        self.module_phase.clone()
    }

    fn get_module_assist(&self) -> Option<ModuleAssist> {
        Some(self.instructions.clone())
    }

    fn get_feedback(&self) -> ReadOnlyMutable<Option<ModuleAssist>> {
        self.feedback_signal.read_only()
    }

    fn handle_module_assist_ended(&self, module_assist_type: ModuleAssistType) {
        if let ModuleAssistType::Feedback = module_assist_type {
            self.set_play_phase(ModulePlayPhase::Ending(Some(ModuleEnding::Next)))
        }
    }

    /// The jig player's own Previous / Next: report a finished attempt first, so leaving from
    /// the score card still counts, then hand navigation back.
    fn handle_navigation(&self, message: JigToModulePlayerMessage) {
        match message {
            JigToModulePlayerMessage::Next => {
                if self.best.lock_ref().is_some() {
                    self.report();
                }
                let _ =
                    IframeAction::new(ModuleToJigPlayerMessage::Next).try_post_message_to_player();
            }
            JigToModulePlayerMessage::Previous => {
                if self.best.lock_ref().is_some() {
                    self.report();
                }
                let _ = IframeAction::new(ModuleToJigPlayerMessage::Previous)
                    .try_post_message_to_player();
            }
            _ => {}
        }
    }

    fn get_module_config(&self) -> ModuleConfig {
        ModuleConfig {
            navigation_handler: PlayerNavigationHandler::Module,
            // the module draws its own timer chip
            timer: None,
        }
    }
}
