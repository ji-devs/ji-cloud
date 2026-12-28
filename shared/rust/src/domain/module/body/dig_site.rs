//! Dig Site: an archaeological dig. Students dig up the artifacts of a period, brush them clean and
//! find out about them.

use crate::domain::module::{
    body::{Audio, Body, BodyConvert, BodyExt, Image, ModuleAssist, StepExt, ThemeId},
    ModuleKind,
};
use serde::{Deserialize, Serialize};
use std::{collections::HashSet, ops::RangeInclusive};
use uuid::Uuid;

/// Fewest and most artifacts in a set
pub const SET_SIZE: RangeInclusive<usize> = 2..=20;
/// Fewest and most squares along each side of the site
pub const GRID_SIZE: RangeInclusive<u8> = 2..=4;
/// Most artifacts hidden in one round
pub const MAX_PER_ROUND: usize = 8;

/// The body for [`DigSite`](crate::domain::module::ModuleKind::DigSite) modules.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "DigSiteModuleData"))]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<(), Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::DigSite(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content.as_ref().map_or(false, Content::is_complete)
    }

    fn kind() -> ModuleKind {
        ModuleKind::DigSite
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
            Body::DigSite(data) => Ok(data),
            _ => Err("cannot convert body to dig site!"),
        }
    }
}

/// The content of a Dig Site.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "DigSiteContent"))]
pub struct Content {
    /// The editor state
    pub editor_state: EditorState,
    /// The theme, for what Jigzi shows around the dig
    pub theme: ThemeId,
    /// What students are told before they start. Without a text, the player says how to dig.
    pub instructions: ModuleAssist,
    /// The starter set that the teacher chose
    pub starter: DigSiteStarter,
    /// The period, as the teacher wrote it
    pub period: DigSitePeriod,
    /// The whole set. Each round hides some of it. Empty until the editor fills in the starter set.
    pub artifacts: Vec<DigSiteArtifact>,
    /// The play settings
    pub play_settings: PlaySettings,
}

impl Content {
    /// How many artifacts a round hides: never more than the squares or the set
    pub fn hidden_count(&self) -> usize {
        let squares = usize::from(self.play_settings.grid_size).pow(2);
        usize::from(self.play_settings.artifacts_per_round)
            .min(squares)
            .min(self.artifacts.len())
            .min(MAX_PER_ROUND)
    }

    /// Whether the period has a name, and every artifact is ready to be found
    pub fn is_complete(&self) -> bool {
        !self.period.name.trim().is_empty()
            && SET_SIZE.contains(&self.artifacts.len())
            && GRID_SIZE.contains(&self.play_settings.grid_size)
            && self.play_settings.artifacts_per_round > 0
            && self.artifacts.iter().all(DigSiteArtifact::is_complete)
    }
}

/// The set of artifacts that a dig starts from
#[derive(Default, Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum DigSiteStarter {
    /// Second Temple period
    #[default]
    SecondTemple,
    /// First Temple period
    FirstTemple,
    /// Ancient Egypt
    AncientEgypt,
    /// A period of the teacher's own
    Own,
}

/// A period in history
#[derive(Default, Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct DigSitePeriod {
    /// Such as "Second Temple period"
    pub name: String,
    /// Such as "516 BCE to 70 CE"
    pub dates: String,
    /// Where the dig is, such as "Jerusalem"
    pub location: String,
    /// The scenery around the dig
    pub landscape: DigSiteLandscape,
}

/// The scenery around the dig
#[derive(Default, Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum DigSiteLandscape {
    /// A street and tunnel of Second Temple times, under Jerusalem
    #[default]
    JerusalemUnderground,
    /// Desert
    Desert,
    /// Green hills
    Hills,
    /// Sea coast
    Coast,
}

/// One artifact
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct DigSiteArtifact {
    /// Stays the same when the teacher changes the artifact, so that the records of earlier plays
    /// still match it. The artifacts of a starter set have the same ids in every dig.
    pub id: Uuid,
    /// The name
    pub name: String,
    /// What students read about it
    pub info: String,
    /// One of the built-in 3D models, by the name of its file, such as "coin"
    pub model: Option<String>,
    /// A picture, instead of a 3D model
    pub image: Option<Image>,
    /// The teacher's recording
    pub audio: Option<Audio>,
}

impl DigSiteArtifact {
    /// Whether it has a name, a look, and something to read or hear
    pub fn is_complete(&self) -> bool {
        !self.name.trim().is_empty()
            && (self.model.is_some() || self.image.is_some())
            && (self.audio.is_some() || !self.info.trim().is_empty())
    }
}

/// The play settings
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "DigSitePlaySettings"))]
pub struct PlaySettings {
    /// Squares along each side of the site
    pub grid_size: u8,
    /// Artifacts hidden in each round
    pub artifacts_per_round: u8,
    /// Whether students hear a whole recording before they collect the points
    pub listen_to_end: bool,
    /// Whether an artifact with a recording shows its text too
    pub show_text: bool,
}

impl Default for PlaySettings {
    fn default() -> Self {
        Self {
            grid_size: 4,
            artifacts_per_round: 4,
            listen_to_end: true,
            show_text: true,
        }
    }
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "DigSiteEditorState"))]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "DigSiteStep"))]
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
            Self::One => "Period",
            Self::Two => "Artifacts",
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

    fn artifact(name: &str) -> DigSiteArtifact {
        DigSiteArtifact {
            name: name.to_owned(),
            info: "Found in a cave.".to_owned(),
            model: Some("coin".to_owned()),
            ..Default::default()
        }
    }

    fn dig(artifacts: usize, grid_size: u8, artifacts_per_round: u8) -> Content {
        Content {
            period: DigSitePeriod {
                name: "First Temple period".to_owned(),
                ..Default::default()
            },
            artifacts: (0..artifacts).map(|_| artifact("Coin")).collect(),
            play_settings: PlaySettings {
                grid_size,
                artifacts_per_round,
                ..Default::default()
            },
            ..Default::default()
        }
    }

    #[test]
    fn a_round_hides_no_more_than_the_squares_or_the_set() {
        let hidden = |artifacts, grid, per_round| dig(artifacts, grid, per_round).hidden_count();
        assert_eq!(hidden(10, 4, 4), 4);
        assert_eq!(hidden(10, 2, 8), 4);
        assert_eq!(hidden(3, 4, 8), 3);
        assert_eq!(hidden(20, 4, 12), MAX_PER_ROUND);
    }

    #[test]
    fn it_is_complete_once_every_artifact_is() {
        assert!(dig(2, 2, 1).is_complete());
        assert!(!dig(1, 2, 1).is_complete());
        assert!(!dig(21, 4, 4).is_complete());
        assert!(!dig(2, 5, 1).is_complete());
        assert!(!dig(2, 2, 0).is_complete());

        let mut unnamed_period = dig(2, 2, 1);
        unnamed_period.period.name = "  ".to_owned();
        assert!(!unnamed_period.is_complete());

        let complete = artifact("Coin");
        let with = |change: fn(&mut DigSiteArtifact)| {
            let mut changed = complete.clone();
            change(&mut changed);
            changed.is_complete()
        };
        assert!(!with(|it| it.name.clear()));
        assert!(!with(|it| it.model = None));
        assert!(!with(|it| it.info.clear()));
        // A recording is enough: students hear it.
        assert!(with(|it| {
            it.info.clear();
            it.audio = Some(Audio {
                id: crate::domain::audio::AudioId(Uuid::nil()),
                lib: crate::media::MediaLibrary::User,
            });
        }));
    }
}
