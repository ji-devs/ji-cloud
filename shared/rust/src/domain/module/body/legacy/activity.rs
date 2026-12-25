use crate::domain::module::body::_groups::design::{TraceShape, YoutubeUrl};
use serde::{Deserialize, Serialize};
use serde_with::skip_serializing_none;

#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum Activity {
    AskQuestions(AskQuestions),
    SaySomething(SaySomething),
    Soundboard(Soundboard),
    Video(Video),
    Puzzle(Puzzle),
    TalkType(TalkType),
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct AskQuestions {
    pub items: Vec<QuestionItem>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct QuestionItem {
    pub question_filename: Option<String>,
    pub answer_filename: Option<String>,
    pub wrong_filename: Option<String>,
    pub hotspot: Hotspot,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SaySomething {
    pub advance_trigger: AdvanceTrigger,

    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,

    #[cfg_attr(feature = "ts", ts(optional))]
    pub advance_index: Option<usize>,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Soundboard {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub bg_audio_filename: Option<String>,
    /// this isn't actually used for anything
    #[cfg_attr(feature = "ts", ts(optional))]
    pub highlight_color: Option<String>,
    /// this isn't actually used for anything
    pub one_at_a_time: bool,
    pub show_hints: bool,
    pub items: Vec<SoundboardItem>,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct SoundboardItem {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub text: Option<String>,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub jump_index: Option<usize>,
    pub hotspot: Hotspot,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Video {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub transform_matrix: Option<[f64; 16]>,
    pub src: VideoSource,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub range: Option<(f64, f64)>,
}
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum VideoSource {
    Youtube(YoutubeUrl),
    Direct(String),
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Puzzle {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub jump_index: Option<usize>,
    pub fly_back_to_origin: bool,
    pub show_preview: bool,
    // doesn't seem to have any effect anywhere...
    pub show_hints: bool,
    // on ipad it's 3d bevel, but on web app nothing, so nothing..
    pub theme: PuzzleTheme,
    pub items: Vec<PuzzleItem>,
}
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum PuzzleTheme {
    Regular,
    Extrude,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct PuzzleItem {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,
    pub hotspot: Hotspot,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TalkType {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub jump_index: Option<usize>,
    pub show_hints: bool,
    pub items: Vec<TalkTypeItem>,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TalkTypeItem {
    #[cfg_attr(feature = "ts", ts(optional))]
    pub texts: Option<Vec<String>>,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,
    pub answer_kind: TalkTypeAnswerKind,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub input_language: Option<String>,
    pub hotspot: Hotspot,
}
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum TalkTypeAnswerKind {
    Text,
    Audio,
}

////////// used in multiple activities
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum AdvanceTrigger {
    AudioEnd,
    Tap,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Hotspot {
    pub shape: TraceShape,
    #[cfg_attr(feature = "ts", ts(optional))]
    pub transform_matrix: Option<[f64; 16]>,
}
