//! Shoresh Wheel: a ring of persons and a star of tenses that students turn to make Hebrew verbs
//! from a root. Each mode is a game of its own, chosen when the activity is added.
//!
//! The verbs themselves are made by the player, from the root's letters.

use crate::domain::module::{
    body::{_groups::design::BaseContent, Body, BodyConvert, BodyExt, ModeExt, StepExt, ThemeId},
    ModuleKind,
};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

/// Most verbs in a game
pub const MAX_ROUNDS: u8 = 20;

/// The body for [`ShoreshWheel`](crate::domain::module::ModuleKind::ShoreshWheel) modules.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "ShoreshWheelModuleData")
)]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<Mode, Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::ShoreshWheel(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content.as_ref().map_or(false, Content::is_complete)
    }

    fn kind() -> ModuleKind {
        ModuleKind::ShoreshWheel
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
        Some("How will students use the Shoresh Wheel?")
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
            Body::ShoreshWheel(data) => Ok(data),
            _ => Err("cannot convert body to shoresh wheel!"),
        }
    }
}

/// The content of a Shoresh Wheel activity.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "ShoreshWheelContent"))]
pub struct Content {
    /// The design group: instructions and feedback (theme, backgrounds and stickers are unused)
    pub base: BaseContent,

    /// The editor state
    pub editor_state: EditorState,

    /// The game
    pub mode: Mode,

    /// The roots to play with, each as its three letters without vowels. Empty: all of them.
    #[serde(default)]
    pub roots: Vec<String>,

    /// The binyanim to play with. Empty: all of them.
    #[serde(default)]
    pub binyanim: Vec<Binyan>,

    /// The tenses to play with. Empty: all of them.
    #[serde(default)]
    pub tenses: Vec<Tense>,

    /// Play settings
    #[serde(default)]
    pub play_settings: PlaySettings,
}

impl Content {
    /// Every root has three Hebrew letters. Whether a root is used in the chosen binyanim is
    /// checked by the editor, which knows the verbs.
    pub fn is_complete(&self) -> bool {
        self.roots.iter().all(|root| {
            root.chars().count() == 3 && root.chars().all(|c| ('\u{5d0}'..='\u{5ea}').contains(&c))
        })
    }
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "ShoreshWheelEditorState")
)]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// The games.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "ShoreshWheelMode"))]
pub enum Mode {
    /// Turn the wheel and see every form of a verb; no score
    #[default]
    ExploreVerbs,
    /// Find the root letters on the Alef-Bet wheel, then make the verb
    BuildTheShoresh,
    /// Turn the wheel to the verb given in English
    MakeTheVerb,
}

impl ModeExt for Mode {
    fn get_list() -> Vec<Self> {
        vec![Self::ExploreVerbs, Self::BuildTheShoresh, Self::MakeTheVerb]
    }

    fn as_str_id(&self) -> &'static str {
        match self {
            Self::ExploreVerbs => "explore-verbs",
            Self::BuildTheShoresh => "build-the-shoresh",
            Self::MakeTheVerb => "make-the-verb",
        }
    }

    fn label(&self) -> &'static str {
        const STR_EXPLORE_VERBS: &str = "Spin & explore verbs";
        const STR_BUILD_THE_SHORESH: &str = "Build the shoresh";
        const STR_MAKE_THE_VERB: &str = "Make the verb";

        match self {
            Self::ExploreVerbs => STR_EXPLORE_VERBS,
            Self::BuildTheShoresh => STR_BUILD_THE_SHORESH,
            Self::MakeTheVerb => STR_MAKE_THE_VERB,
        }
    }
}

/// A verb pattern.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[allow(missing_docs)]
pub enum Binyan {
    Paal,
    Nifal,
    Piel,
    Pual,
    Hifil,
    Hufal,
    Hitpael,
}

/// A point of the star.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[allow(missing_docs)]
pub enum Tense {
    Past,
    Present,
    Future,
    Command,
    Infinitive,
    ActionNoun,
}

/// Play settings
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(
    feature = "ts",
    derive(ts_rs::TS),
    ts(rename = "ShoreshWheelPlaySettings")
)]
#[serde(default)]
pub struct PlaySettings {
    /// Show what each verb means in English. Make the verb always does.
    pub show_english: bool,
    /// Verbs in a game, up to [`MAX_ROUNDS`]
    pub rounds: u8,
    /// Tries for each verb. None: no limit.
    pub tries: Option<u8>,
}

impl PlaySettings {
    /// The settings of a new activity. Finding the root letters makes a verb longer.
    pub fn for_mode(mode: Mode) -> Self {
        let default = Self::default();
        match mode {
            Mode::BuildTheShoresh => Self {
                rounds: 3,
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
            rounds: 5,
            tries: None,
        }
    }
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "ShoreshWheelStep"))]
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

    #[test]
    fn every_new_mode_is_complete() {
        for mode in Mode::get_list() {
            assert!(ModuleData::new_with_mode_and_theme(mode, ThemeId::Blank).is_complete());
        }
        assert!(!ModuleData::default().is_complete());
    }

    #[test]
    fn a_root_is_three_hebrew_letters() {
        let content = |root: &str| Content {
            roots: vec![root.into()],
            ..Default::default()
        };
        assert!(content("כתב").is_complete());
        assert!(!content("כת").is_complete());
        assert!(!content("abc").is_complete());
    }
}
