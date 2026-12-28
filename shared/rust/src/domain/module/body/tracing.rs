//! Tracing: a student traces a letter, number or shape, and is scored on staying inside the
//! lines and following stroke order.
//!
//! The body is self-contained: every item stores its own strokes, so a saved activity never
//! changes when a built-in set or a shared alphabet is edited later.

use crate::domain::{
    module::{
        body::{
            _groups::design::BaseContent, Audio, Body, BodyConvert, BodyExt, Image, StepExt,
            ThemeId,
        },
        ModuleKind,
    },
    tracing_alphabet::TracingAlphabetId,
};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use uuid::Uuid;

pub mod path;
pub mod validation;

pub use validation::*;

/// Default lane width, in glyph units
pub const DEFAULT_LANE_WIDTH: f32 = 160.0;
/// Narrowest lane a teacher can pick, in glyph units
pub const MIN_LANE_WIDTH: f32 = 60.0;
/// Widest lane a teacher can pick, in glyph units
pub const MAX_LANE_WIDTH: f32 = 260.0;
/// Size of the square glyph box, in glyph units
pub const GLYPH_BOX: f32 = 1000.0;
/// Baseline of letters in the glyph box
pub const BASELINE_Y: f32 = 780.0;
/// Most items one activity can hold
pub const MAX_ITEMS: usize = 50;
/// Default passing score
pub const DEFAULT_PASSING_SCORE: u8 = 70;

/// The body for [`Tracing`](crate::domain::module::ModuleKind::Tracing) modules.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "TracingModuleData"))]
pub struct ModuleData {
    /// The content
    pub content: Option<Content>,
}

impl BodyExt<(), Step> for ModuleData {
    fn as_body(&self) -> Body {
        Body::Tracing(self.clone())
    }

    fn is_complete(&self) -> bool {
        self.content
            .as_ref()
            .map_or(false, |content| content.is_valid())
    }

    fn kind() -> ModuleKind {
        ModuleKind::Tracing
    }

    fn new_with_mode_and_theme(_mode: (), theme: ThemeId) -> Self {
        Self {
            content: Some(Content {
                base: BaseContent {
                    theme,
                    ..Default::default()
                },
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
            Body::Tracing(data) => Ok(data),
            _ => Err("cannot convert body to tracing!"),
        }
    }
}

/// The content of a tracing activity.
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "TracingContent"))]
pub struct Content {
    /// The design group: theme, backgrounds, stickers, instructions
    pub base: BaseContent,

    /// The editor state
    pub editor_state: EditorState,

    /// What the sidebar tabs and the Alphabet dropdown point at
    #[serde(default)]
    pub source: ItemSource,

    /// One, a range, or picked items
    #[serde(default)]
    pub selection: Selection,

    /// The items, in play order (1 to [`MAX_ITEMS`])
    #[serde(default)]
    pub items: Vec<TraceItem>,

    /// Play settings
    #[serde(default)]
    pub play_settings: PlaySettings,
}

impl Content {
    /// Content is valid with at least one item, at most [`MAX_ITEMS`], and every item valid.
    pub fn is_valid(&self) -> bool {
        !self.items.is_empty()
            && self.items.len() <= MAX_ITEMS
            && self.items.iter().all(|item| validate_item(item).is_ok())
    }
}

/// Editor state
#[derive(Default, Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "TracingEditorState"))]
pub struct EditorState {
    /// the current step
    pub step: Step,

    /// the completed steps
    pub steps_completed: HashSet<Step>,
}

/// Where the activity's items come from.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum ItemSource {
    /// One of the built-in sets
    BuiltIn {
        /// The set
        set: BuiltInSet,
        /// Upper or lower case (ignored for sets without case)
        case: LetterCase,
    },
    /// A language added by a teacher and shared with everyone
    SharedAlphabet {
        /// The alphabet
        id: TracingAlphabetId,
        /// Upper or lower case (ignored for alphabets without case)
        case: LetterCase,
    },
    /// Teacher pictures with strokes drawn over them
    Upload,
}

impl Default for ItemSource {
    fn default() -> Self {
        Self::BuiltIn {
            set: BuiltInSet::English,
            case: LetterCase::Upper,
        }
    }
}

/// The built-in sets.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum BuiltInSet {
    /// English letters (upper and lower case)
    English,
    /// Hebrew print letters
    HebrewPrint,
    /// Hebrew cursive letters
    HebrewCursive,
    /// Numbers 0–9
    Numbers,
    /// Basic shapes
    Shapes,
}

impl BuiltInSet {
    /// Whether this set has upper and lower case
    pub fn has_case(&self) -> bool {
        matches!(self, Self::English)
    }
}

/// Letter case.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Hash, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum LetterCase {
    /// Capital letters
    #[default]
    Upper = 0,
    /// Small letters
    Lower = 1,
}

/// How the teacher chose the items.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Selection {
    /// A single item
    #[default]
    One,
    /// Every glyph between two labels, inclusive, in set order
    Range {
        /// First label
        from: String,
        /// Last label
        to: String,
    },
    /// Any set of items, in the teacher's order
    Pick,
}

/// One thing to trace.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TraceItem {
    /// Stable id, used for reporting
    pub id: Uuid,
    /// "A", "א", "Б", "7", "Heart"
    pub label: String,
    /// In the order students must trace them
    pub strokes: Vec<Stroke>,
    /// Lane width in glyph units, default 160, range 60–260
    #[serde(default = "default_lane_width")]
    pub lane_width: f32,
    /// Picture or glyph outline shown under the lanes
    #[serde(default)]
    pub guide: Option<Guide>,
    /// The item's sound
    #[serde(default)]
    pub audio: Option<Audio>,
}

impl TraceItem {
    /// A new item with no guide or audio
    pub fn new(id: Uuid, label: impl Into<String>, strokes: Vec<Stroke>, lane_width: f32) -> Self {
        Self {
            id,
            label: label.into(),
            strokes,
            lane_width,
            guide: None,
            audio: None,
        }
    }
}

fn default_lane_width() -> f32 {
    DEFAULT_LANE_WIDTH
}

/// One stroke: SVG path data, one subpath, commands M L C Q only, in the 1000×1000 box with
/// y down. The direction to trace is the path's direction.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Stroke {
    /// The path data
    pub path: String,
}

impl Stroke {
    /// Create a stroke from path data
    pub fn new(path: impl Into<String>) -> Self {
        Self { path: path.into() }
    }
}

/// What is shown under the lanes.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Guide {
    /// A picture (teacher uploads, letter pictures)
    Image(Image),
    /// SVG path data in the same 1000 box (glyph outline from a font)
    Outline(String),
}

/// Play settings.
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "TracingPlaySettings"))]
#[serde(default)]
pub struct PlaySettings {
    /// 0–100
    pub passing_score: u8,
    /// How far past the lane edge still counts as inside
    pub strictness: Strictness,
    /// Finished tries allowed per item
    pub attempts: Attempts,
    /// What happens when a stroke is drawn out of order
    pub out_of_order: OutOfOrder,
    /// Numbers and the pencil hint
    pub show_start: bool,
    /// Show the score card
    pub show_score: bool,
    /// Show the color picker
    pub student_picks_color: bool,
    /// Unlock the fun cursors after a passing try
    pub unlock_cursors: bool,
}

impl Default for PlaySettings {
    fn default() -> Self {
        Self {
            passing_score: DEFAULT_PASSING_SCORE,
            strictness: Strictness::default(),
            attempts: Attempts::default(),
            out_of_order: OutOfOrder::default(),
            show_start: true,
            show_score: true,
            student_picks_color: true,
            unlock_cursors: true,
        }
    }
}

/// How strict scoring is about staying inside the lines.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Default, Hash)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Strictness {
    /// Half a lane width past the edge still counts
    Gentle,
    /// A quarter lane width past the edge still counts
    #[default]
    Medium,
    /// Only inside the lane counts
    Strict,
}

/// How many finished tries a student gets per item.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum Attempts {
    /// No limit
    #[default]
    Unlimited,
    /// At most this many (the editor offers 1 or 3)
    Limited(u8),
}

impl Attempts {
    /// Whether another try is allowed after `tries` finished tries
    pub fn allows_another(&self, tries: u16) -> bool {
        match self {
            Self::Unlimited => true,
            Self::Limited(n) => tries < *n as u16,
        }
    }
}

/// What happens when a student starts a stroke that is not the next one.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum OutOfOrder {
    /// Remove the stroke and show where to start
    #[default]
    StopAndShowStart,
    /// Keep the stroke, lose points
    ContinueLosePoints,
}

/// The Steps
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "TracingStep"))]
pub enum Step {
    /// Design
    #[default]
    One,
    /// Content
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
        const STR_DESIGN: &str = "Design";
        const STR_CONTENT: &str = "Content";
        const STR_SETTINGS: &str = "Settings";
        const STR_PREVIEW: &str = "Preview";

        match self {
            Self::One => STR_DESIGN,
            Self::Two => STR_CONTENT,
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn body_round_trips() {
        let mut data = ModuleData::new_with_mode_and_theme((), ThemeId::default());
        let content = data.content.as_mut().unwrap();
        content.items.push(TraceItem::new(
            Uuid::from_u128(1),
            "A",
            vec![
                Stroke::new("M500 180 L290 780"),
                Stroke::new("M500 180 L710 780"),
                Stroke::new("M360 580 L640 580"),
            ],
            DEFAULT_LANE_WIDTH,
        ));
        content.selection = Selection::Range {
            from: "A".into(),
            to: "C".into(),
        };
        content.play_settings.attempts = Attempts::Limited(3);
        assert!(data.is_complete());

        let json = serde_json::to_value(data.as_body()).unwrap();
        let body: Body = serde_json::from_value(json).unwrap();
        let back = ModuleData::try_from(body).unwrap();
        assert_eq!(back.content.unwrap().items.len(), 1);
    }

    #[test]
    fn empty_is_not_complete() {
        let data = ModuleData::new_with_mode_and_theme((), ThemeId::default());
        assert!(!data.is_complete());
    }

    #[test]
    fn play_settings_default_from_empty_object() {
        let settings: PlaySettings = serde_json::from_str("{}").unwrap();
        assert_eq!(settings, PlaySettings::default());
        let partial: PlaySettings = serde_json::from_str(r#"{"passing_score": 50}"#).unwrap();
        assert_eq!(partial.passing_score, 50);
        assert!(partial.show_start);
    }

    #[test]
    fn attempts_limits() {
        assert!(Attempts::Unlimited.allows_another(100));
        assert!(Attempts::Limited(3).allows_another(2));
        assert!(!Attempts::Limited(3).allows_another(3));
    }
}
