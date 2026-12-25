//! Word Puzzles: a teacher builds a word list (typed or suggested from a topic), adds pictures
//! and sounds, and students play it as a **word search** or a **crossword**.
//!
//! The body is self-contained: the generated grids are stored, so every student sees the same
//! puzzle until the teacher shuffles or rearranges.

use crate::domain::module::{
    body::{
        _groups::design::BaseContent, Audio, Body, BodyConvert, BodyExt, Image, ModeExt, StepExt,
        ThemeId,
    },
    ModuleKind,
};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use uuid::Uuid;

pub mod validation;

pub use validation::*;

/// Fewest words in a puzzle
pub const MIN_WORDS: usize = 4;
/// Most words in a puzzle
pub const MAX_WORDS: usize = 15;
/// Longest topic, in characters
pub const MAX_TOPIC_CHARS: usize = 60;
/// Longest clue, in characters
pub const MAX_CLUE_CHARS: usize = 80;
/// Fewest placed crossword entries for a playable crossword
pub const MIN_CROSSWORD_ENTRIES: usize = 4;
/// Smallest word search grid
pub const MIN_GRID_SIZE: u8 = 8;
/// Largest word search grid
pub const MAX_GRID_SIZE: u8 = 14;
/// Shortest countdown, in seconds
pub const MIN_COUNTDOWN_SECONDS: u16 = 60;
/// Longest countdown, in seconds
pub const MAX_COUNTDOWN_SECONDS: u16 = 600;
/// Default countdown, in seconds
pub const DEFAULT_COUNTDOWN_SECONDS: u16 = 180;

/// The body for [`WordPuzzles`](crate::domain::module::ModuleKind::WordPuzzles) modules.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "WordPuzzlesModuleData")
)]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<Mode, Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::WordPuzzles(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content
            .as_ref()
            .map_or(false, |content| content.is_complete())
    }

    fn kind() -> ModuleKind {
        ModuleKind::WordPuzzles
    }

    fn new_with_mode_and_theme(mode: Mode, theme: ThemeId) -> Self {
        Self {
            content: Some(Content {
                base: BaseContent {
                    theme,
                    ..Default::default()
                },
                mode,
                ..Default::default()
            }),
        }
    }

    fn mode(&self) -> Option<Mode> {
        self.content.as_ref().map(|content| content.mode)
    }

    fn requires_choose_mode(&self) -> bool {
        self.content.is_none()
    }

    fn choose_mode_header() -> Option<&'static str> {
        Some("Which word game do you want to make?")
    }

    fn choose_mode_subtitle() -> Option<&'static str> {
        Some("Both use the same word list. You can switch later.")
    }

    fn choose_mode_fallback_element() -> Option<&'static str> {
        Some("wp-choose-illustration")
    }

    fn set_editor_state_step(&mut self, step: Step) {
        if let Some(content) = self.content.as_mut() {
            content.editor_state.step = step;
        }
    }

    fn set_editor_state_steps_completed(&mut self, steps_completed: HashSet<Step>) {
        if let Some(content) = self.content.as_mut() {
            content.editor_state.steps_completed = steps_completed;
        }
    }

    fn get_editor_state_step(&self) -> Option<Step> {
        self.content
            .as_ref()
            .map(|content| content.editor_state.step)
    }

    fn get_editor_state_steps_completed(&self) -> Option<HashSet<Step>> {
        self.content
            .as_ref()
            .map(|content| content.editor_state.steps_completed.clone())
    }

    fn set_theme(&mut self, theme_id: ThemeId) {
        if let Some(content) = self.content.as_mut() {
            content.base.theme = theme_id;
        }
    }

    fn get_theme(&self) -> Option<ThemeId> {
        self.content.as_ref().map(|content| content.base.theme)
    }
}

impl BodyConvert for ModuleData {}

impl TryFrom<Body> for ModuleData {
    type Error = &'static str;

    fn try_from(body: Body) -> Result<Self, Self::Error> {
        match body {
            Body::WordPuzzles(data) => Ok(data),
            _ => Err("cannot convert body to word puzzles!"),
        }
    }
}

/// The content of a word puzzles activity.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "WordPuzzlesContent"))]
pub struct Content {
    /// The design group: theme, backgrounds, stickers (unused), instructions
    pub base: BaseContent,

    /// The editor state
    pub editor_state: EditorState,

    /// Word search or crossword
    pub mode: Mode,

    /// What the words are about; drives suggested words and clues
    #[serde(default)]
    pub topic: Topic,

    /// The words, in list order ([`MIN_WORDS`] to [`MAX_WORDS`])
    #[serde(default)]
    pub words: Vec<WordItem>,

    /// The stored word search, if generated
    #[serde(default)]
    pub word_search: Option<WordSearchLayout>,

    /// The stored crossword, if generated
    #[serde(default)]
    pub crossword: Option<CrosswordLayout>,

    /// Play settings
    #[serde(default)]
    pub play_settings: PlaySettings,

    /// Set when the activity is part of an Assess & Review JIG: the words come from the JIG's
    /// question bank and each play deals some of them, so no layout is stored.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub assess_review: Option<WordPuzzlesBankSettings>,
}

/// Word Puzzles settings in an Assess & Review JIG.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct WordPuzzlesBankSettings {
    /// How many words each play deals ([`MIN_WORDS`] to [`MAX_WORDS`])
    pub questions_per_play: u8,
    /// The mode the AI picked at build; never changed by the editor
    #[serde(default)]
    pub ai_mode: Option<Mode>,
}

impl Content {
    /// The word list is valid for the current mode: [`MIN_WORDS`] to [`MAX_WORDS`] words, each
    /// valid, with no duplicate grid forms.
    ///
    /// In an Assess & Review JIG the list may hold more than [`MAX_WORDS`] words, since each
    /// play deals only some of them.
    pub fn words_are_valid(&self) -> bool {
        if self.assess_review.is_some() {
            return self.words.len() >= MIN_WORDS
                && word_errors(
                    self.words.iter().map(|word| word.text.as_str()),
                    self.topic.language,
                    self.mode,
                )
                .iter()
                .all(Option::is_none);
        }
        validate_word_list(&self.words, self.topic.language, self.mode).is_ok()
    }

    /// The list is valid and there is a layout for the current mode that covers exactly the
    /// current words (for a crossword, with at least [`MIN_CROSSWORD_ENTRIES`] placed).
    ///
    /// In an Assess & Review JIG layouts are made at play time, so a valid list is enough.
    pub fn is_complete(&self) -> bool {
        if !self.words_are_valid() {
            return false;
        }
        if self.assess_review.is_some() {
            return true;
        }
        match self.mode {
            Mode::WordSearch => self.word_search.as_ref().map_or(false, |layout| {
                layout.matches(&self.words, self.topic.language)
            }),
            Mode::Crossword => self.crossword.as_ref().map_or(false, |layout| {
                layout.matches(&self.words, self.topic.language)
                    && layout.entries.len() >= MIN_CROSSWORD_ENTRIES
            }),
        }
    }

    /// The word with this id
    pub fn word(&self, id: Uuid) -> Option<&WordItem> {
        self.words.iter().find(|word| word.id == id)
    }
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "WordPuzzlesEditorState")
)]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// The two games.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "WordPuzzlesMode"))]
pub enum Mode {
    /// Find the words hidden in a grid of letters
    #[default]
    WordSearch,
    /// Solve the crossword from clues
    Crossword,
}

impl ModeExt for Mode {
    fn get_list() -> Vec<Self> {
        vec![Self::WordSearch, Self::Crossword]
    }

    fn as_str_id(&self) -> &'static str {
        match self {
            Self::WordSearch => "word-search",
            Self::Crossword => "crossword",
        }
    }

    fn label(&self) -> &'static str {
        const STR_WORD_SEARCH: &str = "Word search";
        const STR_CROSSWORD: &str = "Crossword";

        match self {
            Self::WordSearch => STR_WORD_SEARCH,
            Self::Crossword => STR_CROSSWORD,
        }
    }
}

/// What the words are about.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(default)]
pub struct Topic {
    /// The topic, at most [`MAX_TOPIC_CHARS`] characters
    pub text: String,
    /// The students' age band
    pub age: AgeBand,
    /// The language of the words, clues and the player's labels
    pub language: WordLanguage,
}

/// The students' age band.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum AgeBand {
    /// Ages 4–6
    Ages4To6,
    /// Ages 7–9
    #[default]
    Ages7To9,
    /// Ages 10–13
    Ages10To13,
}

impl AgeBand {
    /// Every band, youngest first
    pub const ALL: [Self; 3] = [Self::Ages4To6, Self::Ages7To9, Self::Ages10To13];

    /// "4–6", "7–9" or "10–13"
    pub const fn range_label(&self) -> &'static str {
        match self {
            Self::Ages4To6 => "4–6",
            Self::Ages7To9 => "7–9",
            Self::Ages10To13 => "10–13",
        }
    }

    /// A stable id for elements and the API: "4-6", "7-9" or "10-13"
    pub const fn as_str_id(&self) -> &'static str {
        match self {
            Self::Ages4To6 => "4-6",
            Self::Ages7To9 => "7-9",
            Self::Ages10To13 => "10-13",
        }
    }

    /// The band for an id from [`Self::as_str_id`]
    pub fn from_str_id(id: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|band| band.as_str_id() == id)
    }
}

/// The language of the words.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum WordLanguage {
    /// English: letters A–Z, read left to right
    #[default]
    English,
    /// Hebrew: letters א–ת, read right to left
    Hebrew,
}

impl WordLanguage {
    /// Whether grids and the player read right to left
    pub const fn is_rtl(&self) -> bool {
        matches!(self, Self::Hebrew)
    }

    /// "en" or "he"
    pub const fn code(&self) -> &'static str {
        match self {
            Self::English => "en",
            Self::Hebrew => "he",
        }
    }

    /// The language for a code from [`Self::code`]
    pub fn from_code(code: &str) -> Option<Self> {
        match code {
            "en" => Some(Self::English),
            "he" => Some(Self::Hebrew),
            _ => None,
        }
    }
}

/// Who wrote a word or a clue.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Origin {
    /// Suggested by the suggestions service
    Suggested,
    /// Typed or edited by the teacher
    #[default]
    Teacher,
}

/// One word of the list.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct WordItem {
    /// Stable id, used by layouts and reporting
    pub id: Uuid,
    /// The word as typed (see [`grid_form`] for the letters in the grid)
    pub text: String,
    /// Suggested or typed by the teacher
    #[serde(default)]
    pub origin: Origin,
    /// Picture, shown in the word list when it shows pictures
    #[serde(default)]
    pub image: Option<Image>,
    /// Sound, played when the word is found or solved
    #[serde(default)]
    pub audio: Option<Audio>,
    /// The crossword clue
    #[serde(default)]
    pub clue: Clue,
}

impl WordItem {
    /// A new word with no picture, sound or clue
    pub fn new(id: Uuid, text: impl Into<String>, origin: Origin) -> Self {
        Self {
            id,
            text: text.into(),
            origin,
            image: None,
            audio: None,
            clue: Clue::default(),
        }
    }
}

/// A crossword clue.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(default)]
pub struct Clue {
    /// The clue, at most [`MAX_CLUE_CHARS`] characters
    pub text: String,
    /// Suggested or written by the teacher
    pub origin: Origin,
    /// Picture clue
    pub image: Option<Image>,
    /// Spoken clue, played from the clue panel
    pub audio: Option<Audio>,
}

/// A stored word search.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct WordSearchLayout {
    /// Rows and columns ([`MIN_GRID_SIZE`] to [`MAX_GRID_SIZE`])
    pub size: u8,
    /// `size * size` letters, row-major, in logical order (column 0 is the rightmost column in
    /// Hebrew)
    pub cells: Vec<String>,
    /// One per placed word
    pub placements: Vec<Placement>,
    /// The seed the grid was generated from. A `u32` so it survives JS numbers.
    pub seed: u32,
    /// The grid size the teacher picked. `size` can be larger when the words didn't fit.
    #[serde(default)]
    pub grid_size: GridSize,
}

/// The word search grid size the teacher picked.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum GridSize {
    /// Sized from the words
    #[default]
    Auto,
    /// This many rows and columns (the editor offers 8, 10 and 12)
    Fixed(u8),
}

impl GridSize {
    /// The sizes the editor offers
    pub const OPTIONS: [Self; 4] = [Self::Auto, Self::Fixed(8), Self::Fixed(10), Self::Fixed(12)];
}

impl WordSearchLayout {
    /// The letter at a cell
    pub fn cell(&self, row: u8, col: u8) -> Option<&str> {
        if row >= self.size || col >= self.size {
            return None;
        }
        self.cells
            .get(row as usize * self.size as usize + col as usize)
            .map(String::as_str)
    }

    /// The cells a placement covers, for a word of `len` letters
    pub fn path(placement: &Placement, len: usize) -> Vec<(i32, i32)> {
        let (dr, dc) = placement.dir.delta();
        (0..len as i32)
            .map(|i| (placement.row as i32 + dr * i, placement.col as i32 + dc * i))
            .collect()
    }

    /// Whether this layout covers exactly `words`: one placement per word, each spelling the
    /// word's grid form.
    pub fn matches(&self, words: &[WordItem], language: WordLanguage) -> bool {
        let size = self.size as usize;
        if !(MIN_GRID_SIZE..=MAX_GRID_SIZE).contains(&self.size)
            || self.cells.len() != size * size
            || self.placements.len() != words.len()
        {
            return false;
        }
        words.iter().all(|word| {
            let letters = grid_letters(&word.text, language);
            let mut found = self.placements.iter().filter(|p| p.word_id == word.id);
            match (found.next(), found.next()) {
                (Some(placement), None) => Self::path(placement, letters.len())
                    .into_iter()
                    .zip(letters.iter())
                    .all(|((row, col), letter)| {
                        row >= 0
                            && col >= 0
                            && row < size as i32
                            && col < size as i32
                            && self.cell(row as u8, col as u8) == Some(letter.as_str())
                    }),
                _ => false,
            }
        })
    }
}

/// Where a word sits in a word search.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Placement {
    /// The word
    pub word_id: Uuid,
    /// Row of the first letter
    pub row: u8,
    /// Column of the first letter (logical: column 0 is the rightmost in Hebrew)
    pub col: u8,
    /// The direction the word reads in
    pub dir: Direction,
}

/// The eight directions a word can read in, in logical order. In Hebrew, "Across" runs right
/// to left on screen because renderers mirror the grid.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Direction {
    /// Along a row
    Across,
    /// Down a column
    Down,
    /// Down and across
    DiagonalDown,
    /// Up and across
    DiagonalUp,
    /// Along a row, backwards
    AcrossBack,
    /// Up a column
    DownBack,
    /// Up and back
    DiagonalDownBack,
    /// Down and back
    DiagonalUpBack,
}

impl Direction {
    /// Every direction
    pub const ALL: [Self; 8] = [
        Self::Across,
        Self::Down,
        Self::DiagonalDown,
        Self::DiagonalUp,
        Self::AcrossBack,
        Self::DownBack,
        Self::DiagonalDownBack,
        Self::DiagonalUpBack,
    ];

    /// Row and column step, in logical order
    pub const fn delta(&self) -> (i32, i32) {
        match self {
            Self::Across => (0, 1),
            Self::Down => (1, 0),
            Self::DiagonalDown => (1, 1),
            Self::DiagonalUp => (-1, 1),
            Self::AcrossBack => (0, -1),
            Self::DownBack => (-1, 0),
            Self::DiagonalDownBack => (-1, -1),
            Self::DiagonalUpBack => (1, -1),
        }
    }

    /// The direction for a row and column step
    pub fn from_delta(dr: i32, dc: i32) -> Option<Self> {
        Self::ALL
            .into_iter()
            .find(|dir| dir.delta() == (dr.signum(), dc.signum()))
    }

    /// The same line read the other way
    pub const fn reversed(&self) -> Self {
        match self {
            Self::Across => Self::AcrossBack,
            Self::Down => Self::DownBack,
            Self::DiagonalDown => Self::DiagonalDownBack,
            Self::DiagonalUp => Self::DiagonalUpBack,
            Self::AcrossBack => Self::Across,
            Self::DownBack => Self::Down,
            Self::DiagonalDownBack => Self::DiagonalDown,
            Self::DiagonalUpBack => Self::DiagonalUp,
        }
    }

    /// Whether this is one of the backwards directions
    pub const fn is_backwards(&self) -> bool {
        matches!(
            self,
            Self::AcrossBack | Self::DownBack | Self::DiagonalDownBack | Self::DiagonalUpBack
        )
    }
}

/// A stored crossword.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct CrosswordLayout {
    /// Rows
    pub rows: u8,
    /// Columns
    pub cols: u8,
    /// The placed words
    pub entries: Vec<CrosswordEntry>,
    /// Words that did not fit; left out of crossword play and scoring
    pub unplaced: Vec<Uuid>,
    /// The seed the crossword was generated from
    pub seed: u32,
}

impl CrosswordLayout {
    /// The cells an entry covers, for a word of `len` letters, as `(row, col)`. Not bounds
    /// checked: a stored entry can point past the grid.
    pub fn path(entry: &CrosswordEntry, len: usize) -> Vec<(usize, usize)> {
        let (row, col) = (entry.row as usize, entry.col as usize);
        (0..len)
            .map(|i| {
                if entry.across {
                    (row, col + i)
                } else {
                    (row + i, col)
                }
            })
            .collect()
    }

    /// The solution grid (`rows * cols`, row-major, logical order), `None` for black squares.
    /// Returns `None` if entries disagree on a letter or run out of the grid.
    pub fn solution(
        &self,
        words: &[WordItem],
        language: WordLanguage,
    ) -> Option<Vec<Option<String>>> {
        let (rows, cols) = (self.rows as usize, self.cols as usize);
        let mut grid: Vec<Option<String>> = vec![None; rows * cols];
        for entry in &self.entries {
            let word = words.iter().find(|w| w.id == entry.word_id)?;
            let letters = grid_letters(&word.text, language);
            for ((row, col), letter) in Self::path(entry, letters.len()).into_iter().zip(letters) {
                if row >= rows || col >= cols {
                    return None;
                }
                let cell = &mut grid[row * cols + col];
                match cell {
                    Some(existing) if *existing != letter => return None,
                    _ => *cell = Some(letter),
                }
            }
        }
        Some(grid)
    }

    /// Whether this layout covers exactly `words`: every word is placed once or listed as
    /// unplaced, and the placed words agree where they cross.
    pub fn matches(&self, words: &[WordItem], language: WordLanguage) -> bool {
        if self.entries.len() + self.unplaced.len() != words.len() {
            return false;
        }
        let all_covered = words.iter().all(|word| {
            let placed = self.entries.iter().filter(|e| e.word_id == word.id).count();
            let unplaced = self.unplaced.iter().filter(|id| **id == word.id).count();
            placed + unplaced == 1
        });
        all_covered && self.solution(words, language).is_some()
    }
}

/// A placed crossword word.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct CrosswordEntry {
    /// The word
    pub word_id: Uuid,
    /// Row of the first letter
    pub row: u8,
    /// Column of the first letter (logical: column 0 is the rightmost in Hebrew)
    pub col: u8,
    /// Across (along a row) or down
    pub across: bool,
    /// The clue number
    pub number: u8,
}

/// Play settings.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "WordPuzzlesPlaySettings")
)]
#[serde(default)]
pub struct PlaySettings {
    /// The directions words can run in (word search)
    pub directions: Directions,
    /// What the word list shows (word search)
    pub word_list_shows: WordListShows,
    /// The timer
    pub timer: Timer,
    /// The Hint button
    pub hints: bool,
    /// Play the word's sound when it's found or solved
    pub play_word_sound: bool,
    /// Show the score card at the end
    pub show_score: bool,
    /// How students type (crossword)
    pub crossword_input: CrosswordInput,
    /// When answers are checked (crossword)
    pub check_answers: CheckAnswers,
}

impl Default for PlaySettings {
    fn default() -> Self {
        Self {
            directions: Directions::default(),
            word_list_shows: WordListShows::default(),
            timer: Timer::default(),
            hints: true,
            play_word_sound: true,
            show_score: true,
            crossword_input: CrosswordInput::default(),
            check_answers: CheckAnswers::default(),
        }
    }
}

/// The directions words can run in, in a word search.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(default)]
pub struct Directions {
    /// Along rows
    pub across: bool,
    /// Down columns
    pub down: bool,
    /// Diagonals
    pub diagonal: bool,
    /// Each enabled direction may also read backwards
    pub backwards: bool,
}

impl Default for Directions {
    fn default() -> Self {
        Self {
            across: true,
            down: true,
            diagonal: true,
            backwards: false,
        }
    }
}

impl Directions {
    /// The allowed directions. With none of across, down and diagonal on, across is used, so
    /// a grid can always be built.
    pub fn allowed(&self) -> Vec<Direction> {
        let mut dirs = Vec::new();
        let across = self.across || (!self.down && !self.diagonal);
        if across {
            dirs.push(Direction::Across);
        }
        if self.down {
            dirs.push(Direction::Down);
        }
        if self.diagonal {
            dirs.push(Direction::DiagonalDown);
            dirs.push(Direction::DiagonalUp);
        }
        if self.backwards {
            let back: Vec<Direction> = dirs.iter().map(Direction::reversed).collect();
            dirs.extend(back);
        }
        dirs
    }

    /// Whether a word may read in `dir`
    pub fn allows(&self, dir: Direction) -> bool {
        self.allowed().contains(&dir)
    }
}

/// What the word list shows, in a word search.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum WordListShows {
    /// The words
    #[default]
    Words,
    /// The pictures (the word where there is no picture)
    Pictures,
    /// Only a speaker for each word
    SoundOnly,
    /// Each word's clue (the word where there is no clue); used by Assess & Review JIGs
    Clues,
}

/// The timer.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Timer {
    /// No timer
    #[default]
    Off,
    /// Counts up from 0
    CountUp,
    /// Counts down; the game ends at 0
    CountDown {
        /// Seconds to count down from ([`MIN_COUNTDOWN_SECONDS`] to [`MAX_COUNTDOWN_SECONDS`])
        seconds: u16,
    },
}

impl Timer {
    /// Whether a timer is shown
    pub const fn is_on(&self) -> bool {
        !matches!(self, Self::Off)
    }
}

/// How students type in a crossword.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum CrosswordInput {
    /// An on-screen keyboard (and the physical keyboard)
    #[default]
    Keyboard,
    /// The current word's letters, shuffled, plus two decoys
    LetterTiles,
}

/// When a crossword's answers are checked.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum CheckAnswers {
    /// With the Check button, once every square is filled
    #[default]
    AtTheEnd,
    /// Each word locks as soon as it is correct
    AsTheyType,
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "WordPuzzlesStep"))]
pub enum Step {
    /// Content
    #[default]
    One,
    /// Design
    Two,
    /// Settings
    Three,
    /// Preview
    Four,
}

impl StepExt for Step {
    fn next(&self) -> Option<Self> {
        match self {
            Self::One => Some(Self::Two),
            Self::Two => Some(Self::Three),
            Self::Three => Some(Self::Four),
            Self::Four => None,
        }
    }

    fn as_number(&self) -> usize {
        match self {
            Self::One => 1,
            Self::Two => 2,
            Self::Three => 3,
            Self::Four => 4,
        }
    }

    fn label(&self) -> &'static str {
        const STR_CONTENT: &str = "Content";
        const STR_DESIGN: &str = "Design";
        const STR_SETTINGS: &str = "Settings";
        const STR_PREVIEW: &str = "Preview";

        match self {
            Self::One => STR_CONTENT,
            Self::Two => STR_DESIGN,
            Self::Three => STR_SETTINGS,
            Self::Four => STR_PREVIEW,
        }
    }

    fn get_list() -> Vec<Self> {
        vec![Self::One, Self::Two, Self::Three, Self::Four]
    }

    fn get_preview() -> Self {
        Self::Four
    }
}

/// The default instructions for a mode, topic and language: "Find the {topic} words" or
/// "Solve the {topic} crossword", and the Hebrew equivalents.
pub fn default_instructions(mode: Mode, topic: &str, language: WordLanguage) -> String {
    let topic = topic.trim();
    let text = match (language, mode) {
        (WordLanguage::English, Mode::WordSearch) => format!("Find the {topic} words"),
        (WordLanguage::English, Mode::Crossword) => format!("Solve the {topic} crossword"),
        (WordLanguage::Hebrew, Mode::WordSearch) => format!("מִצְאוּ אֶת מִלּוֹת {topic}"),
        (WordLanguage::Hebrew, Mode::Crossword) => format!("פִּתְרוּ אֶת תַּשְׁבֵּץ {topic}"),
    };
    // An empty topic leaves a double space
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn word(n: u128, text: &str) -> WordItem {
        WordItem::new(Uuid::from_u128(n), text, Origin::Teacher)
    }

    fn sample_words() -> Vec<WordItem> {
        vec![
            word(1, "Cat"),
            word(2, "Dog"),
            word(3, "Owl"),
            word(4, "Bee"),
        ]
    }

    /// An 8×8 grid with the four words across rows 0–3.
    fn sample_word_search(words: &[WordItem]) -> WordSearchLayout {
        let mut cells = vec!["X".to_string(); 64];
        let mut placements = Vec::new();
        for (row, word) in words.iter().enumerate() {
            for (col, letter) in grid_letters(&word.text, WordLanguage::English)
                .into_iter()
                .enumerate()
            {
                cells[row * 8 + col] = letter;
            }
            placements.push(Placement {
                word_id: word.id,
                row: row as u8,
                col: 0,
                dir: Direction::Across,
            });
        }
        WordSearchLayout {
            size: 8,
            cells,
            placements,
            seed: 1,
            grid_size: GridSize::Auto,
        }
    }

    #[test]
    fn body_round_trips() {
        let mut data = ModuleData::new_with_mode_and_theme(Mode::WordSearch, ThemeId::default());
        let content = data.content.as_mut().unwrap();
        content.words = sample_words();
        content.word_search = Some(sample_word_search(&content.words));
        content.play_settings.timer = Timer::CountDown { seconds: 120 };
        assert!(data.is_complete());

        let json = serde_json::to_value(data.as_body()).unwrap();
        let body: Body = serde_json::from_value(json).unwrap();
        let back = ModuleData::try_from(body).unwrap();
        let content = back.content.unwrap();
        assert_eq!(content.words.len(), 4);
        assert_eq!(
            content.play_settings.timer,
            Timer::CountDown { seconds: 120 }
        );
    }

    #[test]
    fn empty_is_not_complete() {
        let data = ModuleData::new_with_mode_and_theme(Mode::Crossword, ThemeId::default());
        assert!(!data.is_complete());
    }

    #[test]
    fn stale_layout_is_not_complete() {
        let mut data = ModuleData::new_with_mode_and_theme(Mode::WordSearch, ThemeId::default());
        let content = data.content.as_mut().unwrap();
        content.words = sample_words();
        content.word_search = Some(sample_word_search(&content.words));
        content.words[0].text = "Cow".into();
        assert!(!data.is_complete());
    }

    #[test]
    fn crossword_needs_four_entries() {
        let words = sample_words();
        let layout = CrosswordLayout {
            rows: 5,
            cols: 5,
            entries: vec![CrosswordEntry {
                word_id: words[0].id,
                row: 0,
                col: 0,
                across: true,
                number: 1,
            }],
            unplaced: words[1..].iter().map(|w| w.id).collect(),
            seed: 1,
        };
        assert!(layout.matches(&words, WordLanguage::English));
        let content = Content {
            mode: Mode::Crossword,
            words,
            crossword: Some(layout),
            ..Default::default()
        };
        assert!(!content.is_complete());
    }

    #[test]
    fn crossword_entry_past_the_grid_does_not_match() {
        let words = sample_words();
        let layout = CrosswordLayout {
            rows: 5,
            cols: 5,
            entries: vec![CrosswordEntry {
                word_id: words[0].id,
                row: 250,
                col: 254,
                across: true,
                number: 1,
            }],
            unplaced: words[1..].iter().map(|w| w.id).collect(),
            seed: 1,
        };
        assert!(layout.solution(&words, WordLanguage::English).is_none());
        assert!(!layout.matches(&words, WordLanguage::English));
    }

    #[test]
    fn play_settings_default_from_empty_object() {
        let settings: PlaySettings = serde_json::from_str("{}").unwrap();
        assert_eq!(settings, PlaySettings::default());
        assert!(settings.hints && settings.play_word_sound && settings.show_score);
        assert_eq!(
            settings.directions.allowed(),
            vec![
                Direction::Across,
                Direction::Down,
                Direction::DiagonalDown,
                Direction::DiagonalUp
            ]
        );
    }

    #[test]
    fn directions_backwards_and_fallback() {
        let dirs = Directions {
            across: true,
            down: false,
            diagonal: false,
            backwards: true,
        };
        assert_eq!(
            dirs.allowed(),
            vec![Direction::Across, Direction::AcrossBack]
        );
        let none = Directions {
            across: false,
            down: false,
            diagonal: false,
            backwards: false,
        };
        assert_eq!(none.allowed(), vec![Direction::Across]);
        for dir in Direction::ALL {
            assert_eq!(dir.reversed().reversed(), dir);
            let (dr, dc) = dir.delta();
            assert_eq!(Direction::from_delta(dr * 3, dc * 3), Some(dir));
        }
    }

    #[test]
    fn default_instructions_use_topic() {
        assert_eq!(
            default_instructions(Mode::WordSearch, "Hanukkah", WordLanguage::English),
            "Find the Hanukkah words"
        );
        assert_eq!(
            default_instructions(Mode::Crossword, "", WordLanguage::English),
            "Solve the crossword"
        );
        assert_eq!(
            default_instructions(Mode::WordSearch, "חנוכה", WordLanguage::Hebrew),
            "מִצְאוּ אֶת מִלּוֹת חנוכה"
        );
    }

    #[test]
    fn clues_list_option_round_trips() {
        let json = serde_json::to_string(&WordListShows::Clues).unwrap();
        assert_eq!(json, "\"Clues\"");
        let back: WordListShows = serde_json::from_str(&json).unwrap();
        assert_eq!(back, WordListShows::Clues);
    }

    #[test]
    fn old_bodies_parse_without_assess_review() {
        let content = Content {
            words: sample_words(),
            ..Default::default()
        };
        let mut json = serde_json::to_value(&content).unwrap();
        assert!(json.get("assess_review").is_none());
        json.as_object_mut().unwrap().remove("assess_review");
        let back: Content = serde_json::from_value(json).unwrap();
        assert!(back.assess_review.is_none());
    }

    #[test]
    fn bank_driven_is_complete_with_many_words() {
        let words: Vec<WordItem> = (0..40u128)
            .map(|i| {
                let a = (b'a' + (i / 26) as u8) as char;
                let b = (b'a' + (i % 26) as u8) as char;
                word(i + 1, &format!("word{a}{b}"))
            })
            .collect();
        let mut content = Content {
            mode: Mode::Crossword,
            words,
            ..Default::default()
        };
        // too many words for an ordinary puzzle, and no layout
        assert!(!content.is_complete());
        content.assess_review = Some(WordPuzzlesBankSettings {
            questions_per_play: 8,
            ai_mode: Some(Mode::Crossword),
        });
        assert!(content.is_complete());
        content.words.truncate(3);
        assert!(!content.is_complete());
    }
}
