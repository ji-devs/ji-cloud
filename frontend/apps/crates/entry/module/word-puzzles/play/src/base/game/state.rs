use crate::base::state::Base;
use futures_signals::signal::Mutable;
use gloo_timers::callback::{Interval, Timeout};
use shared::domain::module::body::word_puzzles::Mode;
use std::{
    cell::{Cell, RefCell},
    rc::Rc,
};
use uuid::Uuid;
use word_puzzles_common::selection::Selection;

/// Seconds before Finish appears
pub const FINISH_AFTER_SECONDS: u32 = 60;
/// How long a toast stays
pub const TOAST_MS: u32 = 2_500;
/// How long a hint flashes
pub const HINT_FLASH_MS: u32 = 1_500;
/// How long "Well done!" shows when the score is hidden
pub const WELL_DONE_MS: u32 = 1_500;

#[derive(Clone)]
pub enum Phase {
    Playing,
    WellDone,
    Score(Rc<ScoreInfo>),
}

pub struct ScoreInfo {
    pub score: u8,
    pub stars: u8,
    pub found: usize,
    pub hints: u32,
    pub seconds: u32,
    pub saved_best: bool,
    pub best: u8,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Toast {
    pub word: String,
    pub color: &'static str,
    pub playing_sound: bool,
}

/// Word search state
pub struct WordSearchState {
    /// the drag or keyboard selection in progress
    pub selection: Mutable<Option<Selection>>,
    /// the cells of each found word, as selected (in found order)
    pub found_cells: Mutable<Vec<Vec<(i32, i32)>>>,
    /// the hint's flashing cell
    pub flash: Mutable<Option<(i32, i32)>>,
}

/// Crossword state
pub struct CrosswordState {
    /// typed letters, one per square (`None` for empty and black squares)
    pub typed: Mutable<Vec<Option<String>>>,
    /// squares that can't change any more (solved words, hinted letters)
    pub locked: Mutable<Vec<bool>>,
    /// squares shown wrong after a Check
    pub wrong: Mutable<Vec<usize>>,
    /// the selected entry
    pub entry: Mutable<usize>,
    /// the active square
    pub cell: Mutable<usize>,
    /// letter tiles for the selected entry
    pub tiles: Mutable<Vec<String>>,
    /// Check has run at least once
    pub checked: Cell<bool>,
}

pub enum GameKind {
    WordSearch(WordSearchState),
    Crossword(CrosswordState),
}

pub struct Game {
    pub base: Rc<Base>,
    pub kind: GameKind,
    /// found or solved word ids, in order (their colour is the palette in this order)
    pub found: Mutable<Vec<Uuid>>,
    pub hints: Mutable<u32>,
    /// Words a hint was used on, this attempt
    pub hinted: RefCell<Vec<Uuid>>,
    /// seconds since the attempt started
    pub elapsed: Mutable<u32>,
    pub started: Cell<bool>,
    /// the attempt is ending (stops a final Check from ending it twice)
    pub ending: Cell<bool>,
    pub phase: Mutable<Phase>,
    pub toast: Mutable<Option<Toast>>,
    pub status: Mutable<String>,
    pub interval: RefCell<Option<Interval>>,
    pub toast_timer: RefCell<Option<Timeout>>,
    pub flash_timer: RefCell<Option<Timeout>>,
    pub show_tip: Mutable<bool>,
}

impl Game {
    pub fn new(base: Rc<Base>) -> Rc<Self> {
        let kind = match base.mode {
            Mode::WordSearch => GameKind::WordSearch(WordSearchState {
                selection: Mutable::new(None),
                found_cells: Mutable::new(Vec::new()),
                flash: Mutable::new(None),
            }),
            Mode::Crossword => {
                let len = base.board.as_ref().map_or(0, |b| b.solution.len());
                let first = base
                    .board
                    .as_ref()
                    .and_then(|b| b.entries.first())
                    .and_then(|e| e.cells.first().copied())
                    .unwrap_or(0);
                GameKind::Crossword(CrosswordState {
                    typed: Mutable::new(vec![None; len]),
                    locked: Mutable::new(vec![false; len]),
                    wrong: Mutable::new(Vec::new()),
                    entry: Mutable::new(0),
                    cell: Mutable::new(first),
                    tiles: Mutable::new(Vec::new()),
                    checked: Cell::new(false),
                })
            }
        };
        let show_tip = base.mode == Mode::WordSearch && base.first_play.get();
        let game = Rc::new(Self {
            base,
            kind,
            found: Mutable::new(Vec::new()),
            hints: Mutable::new(0),
            hinted: RefCell::new(Vec::new()),
            elapsed: Mutable::new(0),
            started: Cell::new(false),
            ending: Cell::new(false),
            phase: Mutable::new(Phase::Playing),
            toast: Mutable::new(None),
            status: Mutable::new(String::new()),
            interval: RefCell::new(None),
            toast_timer: RefCell::new(None),
            flash_timer: RefCell::new(None),
            show_tip: Mutable::new(show_tip),
        });
        game.refresh_tiles();
        game
    }

    pub fn word_search(&self) -> Option<&WordSearchState> {
        match &self.kind {
            GameKind::WordSearch(state) => Some(state),
            GameKind::Crossword(_) => None,
        }
    }

    pub fn crossword(&self) -> Option<&CrosswordState> {
        match &self.kind {
            GameKind::Crossword(state) => Some(state),
            GameKind::WordSearch(_) => None,
        }
    }

    pub fn is_playing(&self) -> bool {
        matches!(*self.phase.lock_ref(), Phase::Playing)
    }
}

impl Drop for Game {
    fn drop(&mut self) {
        self.interval.borrow_mut().take();
    }
}
