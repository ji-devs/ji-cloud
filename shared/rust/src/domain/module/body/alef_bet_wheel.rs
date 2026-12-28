//! Alef-Bet Wheel: a ring of letters and a star of vowels that students turn to make sounds. Each
//! mode is a game of its own, chosen when the activity is added.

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

/// Most sounds, words or pictures in a teacher's own list
pub const MAX_ITEMS: usize = 40;
/// Most rounds or questions in a game
pub const MAX_ROUNDS: u8 = 20;

/// The body for [`AlefBetWheel`](crate::domain::module::ModuleKind::AlefBetWheel) modules.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "AlefBetWheelModuleData")
)]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<Mode, Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::AlefBetWheel(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content.as_ref().map_or(false, Content::is_complete)
    }

    fn kind() -> ModuleKind {
        ModuleKind::AlefBetWheel
    }

    fn new_with_mode_and_theme(mode: Mode, theme: ThemeId) -> Self {
        Self {
            content: Some(Content {
                base: BaseContent {
                    theme,
                    ..Default::default()
                },
                mode,
                play_settings: PlaySettings::for_mode(mode),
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
        Some("How will students use the Alef-Bet Wheel?")
    }

    fn choose_mode_subtitle() -> Option<&'static str> {
        Some("Each one is an activity of its own. Add as many as you like to your JIG.")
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
            Body::AlefBetWheel(data) => Ok(data),
            _ => Err("cannot convert body to alef-bet wheel!"),
        }
    }
}

/// The content of an Alef-Bet Wheel activity. A mode reads only the lists and settings it uses.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "AlefBetWheelContent"))]
pub struct Content {
    /// The design group: instructions and feedback (theme, backgrounds and stickers are unused)
    pub base: BaseContent,

    /// The editor state
    pub editor_state: EditorState,

    /// The game
    pub mode: Mode,

    /// The letters on the ring, in order. Empty: all of them.
    #[serde(default)]
    pub letters: Vec<WheelLetter>,

    /// The vowels on the star, in order. Empty: all of them.
    #[serde(default)]
    pub vowels: Vec<WheelVowel>,

    /// The sounds to play with, in order: to build or to find in balloons. Empty: the wheel picks.
    #[serde(default)]
    pub sounds: Vec<WheelSound>,

    /// The teacher's own words, for Word builder, Word balloons and Picture balloons. Empty: the
    /// starter bank.
    #[serde(default)]
    pub words: Vec<WheelWord>,

    /// Play settings
    #[serde(default)]
    pub play_settings: PlaySettings,
}

impl Content {
    /// Every list is within its limit and every word can be played. Empty lists have a fallback,
    /// so an untouched activity is complete.
    pub fn is_complete(&self) -> bool {
        self.sounds.len() <= MAX_ITEMS
            && self.words.len() <= MAX_ITEMS
            && self.words.iter().all(|word| self.word_is_valid(word))
    }

    fn word_is_valid(&self, word: &WheelWord) -> bool {
        !word.text.trim().is_empty()
            && !word.parts.is_empty()
            && (self.mode != Mode::PictureBalloons || word.image.is_some())
    }
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "AlefBetWheelEditorState")
)]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// The games.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "AlefBetWheelMode"))]
pub enum Mode {
    /// Turn the wheel and hear every sound; no score
    #[default]
    Explore,
    /// Turn the wheel to make the sound shown
    BuildTheSound,
    /// Say the sounds the wheel lands on before the time is up
    SayItFast,
    /// Build a word sound by sound, then blend it
    WordBuilder,
    /// Pop the balloons with the wheel's letter
    LetterBalloons,
    /// Pop the words that start with the wheel's sound
    WordBalloons,
    /// Pop the pictures whose names start with the wheel's sound
    PictureBalloons,
}

impl ModeExt for Mode {
    fn get_list() -> Vec<Self> {
        vec![
            Self::Explore,
            Self::BuildTheSound,
            Self::SayItFast,
            Self::WordBuilder,
            Self::LetterBalloons,
            Self::WordBalloons,
            Self::PictureBalloons,
        ]
    }

    fn as_str_id(&self) -> &'static str {
        match self {
            Self::Explore => "explore",
            Self::BuildTheSound => "build-the-sound",
            Self::SayItFast => "say-it-fast",
            Self::WordBuilder => "word-builder",
            Self::LetterBalloons => "letter-balloons",
            Self::WordBalloons => "word-balloons",
            Self::PictureBalloons => "picture-balloons",
        }
    }

    fn label(&self) -> &'static str {
        const STR_EXPLORE: &str = "Spin & explore";
        const STR_BUILD_THE_SOUND: &str = "Build the sound";
        const STR_SAY_IT_FAST: &str = "Say it fast";
        const STR_WORD_BUILDER: &str = "Word builder";
        const STR_LETTER_BALLOONS: &str = "Letter balloons";
        const STR_WORD_BALLOONS: &str = "Word balloons";
        const STR_PICTURE_BALLOONS: &str = "Picture balloons";

        match self {
            Self::Explore => STR_EXPLORE,
            Self::BuildTheSound => STR_BUILD_THE_SOUND,
            Self::SayItFast => STR_SAY_IT_FAST,
            Self::WordBuilder => STR_WORD_BUILDER,
            Self::LetterBalloons => STR_LETTER_BALLOONS,
            Self::WordBalloons => STR_WORD_BALLOONS,
            Self::PictureBalloons => STR_PICTURE_BALLOONS,
        }
    }
}

/// A letter of the ring. Letters whose sound changes with a dot are two letters here.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[allow(missing_docs)]
pub enum WheelLetter {
    Alef,
    Bet,
    Vet,
    Gimel,
    Dalet,
    Hey,
    Vav,
    Zayin,
    Chet,
    Tet,
    Yud,
    Kaf,
    Chaf,
    Lamed,
    Mem,
    Nun,
    Samech,
    Ayin,
    Pey,
    Fey,
    Tsadi,
    Kuf,
    Resh,
    Shin,
    Sin,
    /// With a dot
    Tav,
    /// Without a dot
    TavNoDagesh,
}

/// A vowel of the star.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[allow(missing_docs)]
pub enum WheelVowel {
    Kamatz,
    Patach,
    Tsere,
    Segol,
    Chirik,
    Cholam,
}

/// A letter with its vowel, or alone.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct WheelSound {
    /// The letter
    pub letter: WheelLetter,
    /// None: the letter alone, as at the end of a word
    pub vowel: Option<WheelVowel>,
}

/// A word to build or to find in balloons.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct WheelWord {
    /// Stable id, used for reporting
    pub id: Uuid,
    /// The word with its vowels
    pub text: String,
    /// What it means, in the teacher's language
    #[serde(default)]
    pub meaning: String,
    /// The word's sounds, in order. The first is the one it starts with.
    #[serde(default)]
    pub parts: Vec<WheelWordPart>,
    /// Its picture
    #[serde(default)]
    pub image: Option<Image>,
    /// The word said aloud
    #[serde(default)]
    pub audio: Option<Audio>,
}

/// One sound of a word.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct WheelWordPart {
    /// The letters of the word it covers
    pub text: String,
    /// What to make on the wheel. None: a silent letter, which is only shown.
    pub sound: Option<WheelSound>,
}

/// How fast balloons rise.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum BalloonSpeed {
    /// Slow
    Slow,
    /// Medium
    #[default]
    Medium,
    /// Fast
    Fast,
}

/// Play settings. A mode reads only the ones it uses.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "AlefBetWheelPlaySettings")
)]
#[serde(default)]
pub struct PlaySettings {
    /// Show each sound in English letters
    pub show_english: bool,
    /// Play the sound the wheel lands on
    pub play_sounds: bool,
    /// Sounds, words or rounds in a game, up to [`MAX_ROUNDS`]. A teacher's own list decides
    /// instead when it is shorter.
    pub rounds: u8,
    /// Tries for each sound. None: no limit.
    pub tries: Option<u8>,
    /// The time limit, in seconds, of the timed games
    pub time_limit: u16,
    /// Offer Skip in Say it fast
    pub allow_skip: bool,
    /// How fast balloons rise
    pub balloon_speed: BalloonSpeed,
    /// Add balloons that look or sound almost right
    pub tricky: bool,
    /// Say each word that is popped or built, when it has a recording
    pub play_words: bool,
    /// Blend a word with the slider; off: a button
    pub blend_slider: bool,
}

impl PlaySettings {
    /// The settings of a new activity. A round of balloons takes longer than a question.
    pub fn for_mode(mode: Mode) -> Self {
        let default = Self::default();
        match mode {
            Mode::LetterBalloons | Mode::WordBalloons => Self {
                rounds: 3,
                ..default
            },
            Mode::PictureBalloons => Self {
                time_limit: 60,
                ..default
            },
            _ => default,
        }
    }
}

impl Default for PlaySettings {
    fn default() -> Self {
        Self {
            show_english: true,
            play_sounds: true,
            rounds: 5,
            tries: None,
            time_limit: 30,
            allow_skip: true,
            balloon_speed: BalloonSpeed::Medium,
            tricky: true,
            play_words: true,
            blend_slider: true,
        }
    }
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "AlefBetWheelStep"))]
pub enum Step {
    /// Content
    #[default]
    One,
    /// Settings
    Two,
    /// Preview
    Three,
}

impl StepExt for Step {
    fn next(&self) -> Option<Self> {
        match self {
            Self::One => Some(Self::Two),
            Self::Two => Some(Self::Three),
            Self::Three => None,
        }
    }

    fn as_number(&self) -> usize {
        match self {
            Self::One => 1,
            Self::Two => 2,
            Self::Three => 3,
        }
    }

    fn label(&self) -> &'static str {
        const STR_CONTENT: &str = "Content";
        const STR_SETTINGS: &str = "Settings";
        const STR_PREVIEW: &str = "Preview";

        match self {
            Self::One => STR_CONTENT,
            Self::Two => STR_SETTINGS,
            Self::Three => STR_PREVIEW,
        }
    }

    fn get_list() -> Vec<Self> {
        vec![Self::One, Self::Two, Self::Three]
    }

    fn get_preview() -> Self {
        Self::Three
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn word(text: &str) -> WheelWord {
        WheelWord {
            id: Uuid::from_u128(1),
            text: text.into(),
            meaning: String::new(),
            parts: vec![WheelWordPart {
                text: text.into(),
                sound: None,
            }],
            image: None,
            audio: None,
        }
    }

    #[test]
    fn every_new_mode_is_complete() {
        for mode in Mode::get_list() {
            assert!(ModuleData::new_with_mode_and_theme(mode, ThemeId::Blank).is_complete());
        }
        assert!(!ModuleData::default().is_complete());
    }

    #[test]
    fn a_word_needs_text_and_picture_balloons_need_a_picture() {
        let content = |mode, text| Content {
            mode,
            words: vec![word(text)],
            ..Default::default()
        };
        assert!(content(Mode::WordBalloons, "דָּג").is_complete());
        assert!(!content(Mode::WordBalloons, " ").is_complete());
        assert!(!content(Mode::PictureBalloons, "דָּג").is_complete());
    }

    #[test]
    fn absent_fields_get_their_defaults() {
        let mut saved = serde_json::to_value(Content::default()).unwrap();
        let fields = saved.as_object_mut().unwrap();
        for name in ["letters", "vowels", "sounds", "words", "play_settings"] {
            assert!(fields.remove(name).is_some());
        }
        let content: Content = serde_json::from_value(saved).unwrap();
        assert_eq!(content.play_settings, PlaySettings::default());
        assert!(content.is_complete());
    }
}
