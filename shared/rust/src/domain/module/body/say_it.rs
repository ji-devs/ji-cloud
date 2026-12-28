//! Say It: students say the teacher's words or sentences out loud, and get a score for how closely
//! they said them.

use crate::domain::module::{
    body::{
        _groups::design::Backgrounds, Audio, Body, BodyConvert, BodyExt, ModuleAssist, StepExt,
        ThemeId,
    },
    ModuleKind,
};
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, ops::RangeInclusive};
use uuid::Uuid;

/// Fewest and most words or sentences
pub const ITEM_COUNT: RangeInclusive<usize> = 1..=30;
/// Longest word or sentence, in characters
pub const MAX_TEXT_CHARS: usize = 150;
/// Fewest and most tries for each word
pub const TRIES: RangeInclusive<u8> = 1..=6;
/// Lowest and highest pass mark. Scores go from 0 to 100.
pub const PASS_MARK: RangeInclusive<u8> = 1..=100;

/// The body for [`SayIt`](crate::domain::module::ModuleKind::SayIt) modules.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "SayItModuleData"))]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<(), Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::SayIt(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content.as_ref().map_or(false, Content::is_complete)
    }

    fn kind() -> ModuleKind {
        ModuleKind::SayIt
    }

    fn new_with_mode_and_theme(_mode: (), theme: ThemeId) -> Self {
        Self {
            content: Some(Content {
                theme,
                ..Default::default()
            }),
        }
    }

    fn mode(&self) -> Option<()> {
        None
    }

    fn requires_choose_mode(&self) -> bool {
        false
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
            content.theme = theme_id;
        }
    }

    fn get_theme(&self) -> Option<ThemeId> {
        self.content.as_ref().map(|content| content.theme)
    }
}

impl BodyConvert for ModuleData {}

impl TryFrom<Body> for ModuleData {
    type Error = &'static str;

    fn try_from(body: Body) -> Result<Self, Self::Error> {
        match body {
            Body::SayIt(data) => Ok(data),
            _ => Err("cannot convert body to say it!"),
        }
    }
}

/// The content of a Say It.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "SayItContent"))]
pub struct Content {
    /// The editor state
    pub editor_state: EditorState,
    /// The theme
    pub theme: ThemeId,
    /// The backgrounds
    pub backgrounds: Backgrounds,
    /// What students are told before each word. Without a text, the player has one of its own.
    pub instructions: ModuleAssist,
    /// What a student who reached the pass mark is told. Without a text, the player has one.
    pub passed: ModuleAssist,
    /// What a student who can try again is told. Without a text, the player has one.
    pub not_yet: ModuleAssist,
    /// Whether the teacher gives words or sentences
    pub unit: SayItUnit,
    /// The pronunciation that the teacher teaches
    pub pronunciation: SayItPronunciation,
    /// What students say, in this order
    pub items: Vec<SayItItem>,
    /// The play settings
    pub play_settings: PlaySettings,
}

impl Content {
    /// Whether every item can be said, and the settings make sense
    pub fn is_complete(&self) -> bool {
        ITEM_COUNT.contains(&self.items.len())
            && self.items.iter().all(SayItItem::is_complete)
            && TRIES.contains(&self.play_settings.tries)
            && self
                .play_settings
                .pass_mark
                .map_or(true, |mark| PASS_MARK.contains(&mark))
    }
}

/// What the teacher gives students to say. It changes only what the screens call it.
#[derive(Default, Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum SayItUnit {
    /// Words
    #[default]
    Words,
    /// Sentences
    Sentences,
}

/// How Hebrew is pronounced
#[derive(Default, Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum SayItPronunciation {
    /// As in Israel: Shabbat
    #[default]
    Israeli,
    /// Ashkenazi: Shabbos
    Ashkenazi,
}

/// One word or sentence
#[derive(Default, Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SayItItem {
    /// Stays the same when the teacher changes the item, so that the records of earlier plays
    /// still match it
    pub id: Uuid,
    /// What the student says, in Hebrew or English
    pub text: String,
    /// How it is said, in English letters. May be empty.
    pub transliteration: String,
    /// The teacher's recording
    pub audio: Option<Audio>,
}

impl SayItItem {
    /// Whether there is something to say
    pub fn is_complete(&self) -> bool {
        self.text.chars().any(char::is_alphabetic) && self.text.chars().count() <= MAX_TEXT_CHARS
    }
}

/// The play settings
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "SayItPlaySettings"))]
pub struct PlaySettings {
    /// How many times a student can say each word. The best one counts.
    pub tries: u8,
    /// The score that a student needs, up to 100. `None`: any score is good.
    pub pass_mark: Option<u8>,
    /// Whether it counts in the score of the JIG
    pub counts_in_score: bool,
}

impl Default for PlaySettings {
    fn default() -> Self {
        Self {
            tries: 3,
            pass_mark: Some(70),
            counts_in_score: true,
        }
    }
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "SayItEditorState"))]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "SayItStep"))]
pub enum Step {
    /// Step 1
    #[default]
    One,
    /// Step 2
    Two,
    /// Step 3
    Three,
    /// Step 4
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
        match self {
            Self::One => "Content",
            Self::Two => "Design",
            Self::Three => "Settings",
            Self::Four => "Preview",
        }
    }

    fn get_list() -> Vec<Self> {
        vec![Self::One, Self::Two, Self::Three, Self::Four]
    }

    fn get_preview() -> Self {
        Self::Four
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn saying(texts: &[&str]) -> Content {
        Content {
            items: texts
                .iter()
                .map(|text| SayItItem {
                    text: (*text).to_owned(),
                    ..Default::default()
                })
                .collect(),
            ..Default::default()
        }
    }

    #[test]
    fn it_is_complete_once_every_item_has_something_to_say() {
        assert!(!saying(&[]).is_complete());
        assert!(saying(&["שַׁבָּת שָׁלוֹם"]).is_complete());
        assert!(saying(&["שלום", "Good morning!"]).is_complete());
        assert!(!saying(&["שלום", ""]).is_complete());
        // Nothing in it can be compared with what a student said.
        assert!(!saying(&["18"]).is_complete());
        assert!(!saying(&["?!"]).is_complete());
        assert!(saying(&["a".repeat(MAX_TEXT_CHARS).as_str()]).is_complete());
        assert!(!saying(&["a".repeat(MAX_TEXT_CHARS + 1).as_str()]).is_complete());
        assert!(saying(&vec!["a"; *ITEM_COUNT.end()]).is_complete());
        assert!(!saying(&vec!["a"; ITEM_COUNT.end() + 1]).is_complete());
    }

    #[test]
    fn it_needs_settings_that_can_be_played() {
        let with = |tries: u8, pass_mark: Option<u8>| {
            Content {
                play_settings: PlaySettings {
                    tries,
                    pass_mark,
                    counts_in_score: true,
                },
                ..saying(&["שלום"])
            }
            .is_complete()
        };
        assert!(with(1, None));
        assert!(with(6, Some(100)));
        assert!(!with(0, None));
        assert!(!with(7, None));
        assert!(!with(3, Some(0)));
        assert!(!with(3, Some(101)));
    }
}
