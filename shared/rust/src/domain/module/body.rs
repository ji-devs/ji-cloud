#![allow(missing_docs)]

use super::ModuleKind;
use crate::{
    domain::{
        audio::AudioId,
        image::{ImageFileKind, ImageId},
    },
    media::MediaLibrary,
};
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use std::{
    collections::HashSet,
    fmt::{self, Debug},
    hash::Hash,
};
use strum_macros::{EnumIs, EnumIter, IntoStaticStr};

/// Memory Game Body.
pub mod memory;

/// Talking Poster Body.
pub mod poster;

/// Video Body.
pub mod video;

/// Embed Body.
pub mod embed;

/// Listen & Learn Body.
pub mod tapping_board;

/// Drag & Drop Body.
pub mod drag_drop;

/// Cover Body.
pub mod cover;

/// Resource Cover Body.
pub mod resource_cover;

/// Flashcards .
pub mod flashcards;

/// Quiz Game
pub mod card_quiz;

/// Matching
pub mod matching;

/// Answer This (Previously Find the Answer)
pub mod find_answer;

/// Tracing
pub mod tracing;

/// Word Puzzles
pub mod word_puzzles;

/// Custom Activity
pub mod html_package;

/// Alef-Bet Wheel
pub mod alef_bet_wheel;

/// Shoresh Wheel
pub mod shoresh_wheel;

/// Dig Site
pub mod dig_site;

/// Say It
pub mod say_it;

/// Legacy
pub mod legacy;

/// Groups that share types
pub mod _groups;

/// Extraction of the user-written text of an activity, for search indexing.
pub mod search_text;

/// Body kinds for Modules.
#[derive(Clone, Serialize, Deserialize, Debug, strum_macros::EnumTryAs)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
#[non_exhaustive]
pub enum Body {
    /// Module is a memory game, and has a memory game's body.
    MemoryGame(memory::ModuleData),

    /// Module is matching game, and has a matching game's body.
    Matching(matching::ModuleData),

    /// Module is flashcards, and has a flashcard's body.
    Flashcards(flashcards::ModuleData),

    /// Module is a quiz game, and has a quiz game's body.
    CardQuiz(card_quiz::ModuleData),

    /// Module is a poster, and has a talking poster's body.
    Poster(poster::ModuleData),

    /// Module is a Video, and has a video body.
    Video(video::ModuleData),

    /// Module is a Embed, and has a embed body.
    Embed(embed::ModuleData),

    /// Module is a Listen & Learn, and has a Listen & Learn's body.
    TappingBoard(tapping_board::ModuleData),

    /// Module is a drag & drop, and has a drag & drop's body.
    DragDrop(drag_drop::ModuleData),

    /// Module is a [`Cover`](super::ModuleKind::Cover).
    ///
    /// Cover for Module type
    Cover(cover::ModuleData),

    /// Module is a Resource Cover.
    ResourceCover(resource_cover::ModuleData),

    /// Module is a Answer This (Find the Answer), and has Answer This's (Find the Answer)'s body.
    FindAnswer(find_answer::ModuleData),

    /// Module is a Tracing activity, and has a tracing body.
    Tracing(tracing::ModuleData),

    /// Module is a Word Puzzles activity, and has a word puzzles body.
    WordPuzzles(word_puzzles::ModuleData),

    /// Module is a Custom Activity, and has a custom activity's body.
    HtmlPackage(html_package::ModuleData),

    /// Module is Alef-Bet Wheel, and has its body.
    AlefBetWheel(alef_bet_wheel::ModuleData),

    /// Module is Shoresh Wheel, and has its body.
    ShoreshWheel(shoresh_wheel::ModuleData),

    /// Module is a Dig Site, and has its body.
    DigSite(dig_site::ModuleData),

    /// Module is a Say It, and has its body.
    SayIt(say_it::ModuleData),

    /// Module is a legacy, and has a legacy's body.
    Legacy(legacy::ModuleData),
}

impl Body {
    /// create a new Body for a given ModuleKind
    pub fn new(kind: super::ModuleKind) -> Self {
        match kind {
            super::ModuleKind::Cover => Self::Cover(Default::default()),
            super::ModuleKind::ResourceCover => Self::ResourceCover(Default::default()),
            super::ModuleKind::Memory => Self::MemoryGame(Default::default()),
            super::ModuleKind::CardQuiz => Self::CardQuiz(Default::default()),
            super::ModuleKind::Flashcards => Self::Flashcards(Default::default()),
            super::ModuleKind::Matching => Self::Matching(Default::default()),
            super::ModuleKind::Poster => Self::Poster(Default::default()),
            super::ModuleKind::Video => Self::Video(Default::default()),
            super::ModuleKind::Embed => Self::Embed(Default::default()),
            super::ModuleKind::TappingBoard => Self::TappingBoard(Default::default()),
            super::ModuleKind::DragDrop => Self::DragDrop(Default::default()),
            super::ModuleKind::FindAnswer => Self::FindAnswer(Default::default()),
            super::ModuleKind::Legacy => Self::Legacy(Default::default()),
            super::ModuleKind::Tracing => Self::Tracing(Default::default()),
            super::ModuleKind::WordPuzzles => Self::WordPuzzles(Default::default()),
            super::ModuleKind::HtmlPackage => Self::HtmlPackage(Default::default()),
            super::ModuleKind::AlefBetWheel => Self::AlefBetWheel(Default::default()),
            super::ModuleKind::ShoreshWheel => Self::ShoreshWheel(Default::default()),
            super::ModuleKind::DigSite => Self::DigSite(Default::default()),
            super::ModuleKind::SayIt => Self::SayIt(Default::default()),
        }
    }

    /// Convert this container to a Body wrapper of a specific kind
    pub fn convert_to_body(&self, kind: ModuleKind) -> Result<Self, &'static str> {
        match self {
            Self::MemoryGame(data) => data.convert_to_body(kind),
            Self::Matching(data) => data.convert_to_body(kind),
            Self::Flashcards(data) => data.convert_to_body(kind),
            Self::CardQuiz(data) => data.convert_to_body(kind),
            Self::Poster(data) => data.convert_to_body(kind),
            Self::Video(data) => data.convert_to_body(kind),
            Self::Embed(data) => data.convert_to_body(kind),
            Self::TappingBoard(data) => data.convert_to_body(kind),
            Self::DragDrop(data) => data.convert_to_body(kind),
            Self::Cover(data) => data.convert_to_body(kind),
            Self::ResourceCover(data) => data.convert_to_body(kind),
            Self::FindAnswer(data) => data.convert_to_body(kind),
            Self::Tracing(data) => data.convert_to_body(kind),
            Self::WordPuzzles(data) => data.convert_to_body(kind),
            Self::HtmlPackage(data) => data.convert_to_body(kind),
            Self::AlefBetWheel(data) => data.convert_to_body(kind),
            Self::ShoreshWheel(data) => data.convert_to_body(kind),
            Self::DigSite(data) => data.convert_to_body(kind),
            Self::SayIt(data) => data.convert_to_body(kind),
            Self::Legacy(data) => data.convert_to_body(kind),
        }
    }

    /// Helper to check whether the inner data is complete
    pub fn is_complete(&self) -> bool {
        match self {
            Self::MemoryGame(data) => data.is_complete(),
            Self::Matching(data) => data.is_complete(),
            Self::Flashcards(data) => data.is_complete(),
            Self::CardQuiz(data) => data.is_complete(),
            Self::Poster(data) => data.is_complete(),
            Self::Video(data) => data.is_complete(),
            Self::Embed(data) => data.is_complete(),
            Self::TappingBoard(data) => data.is_complete(),
            Self::DragDrop(data) => data.is_complete(),
            Self::Cover(data) => data.is_complete(),
            Self::ResourceCover(data) => data.is_complete(),
            Self::FindAnswer(data) => data.is_complete(),
            Self::Tracing(data) => data.is_complete(),
            Self::WordPuzzles(data) => data.is_complete(),
            Self::HtmlPackage(data) => data.is_complete(),
            Self::AlefBetWheel(data) => data.is_complete(),
            Self::ShoreshWheel(data) => data.is_complete(),
            Self::DigSite(data) => data.is_complete(),
            Self::SayIt(data) => data.is_complete(),
            Self::Legacy(data) => data.is_complete(),
        }
    }
}

/// Extension trait for interop
/// impl on inner body data
pub trait BodyExt<Mode: ModeExt, Step: StepExt>:
    BodyConvert + TryFrom<Body> + Serialize + DeserializeOwned + Clone + Debug
{
    /// get choose mode list. By default it's the full list
    /// but that can be overridden to re-order or hide some modes
    fn choose_mode_list() -> Vec<Mode> {
        Mode::get_list()
    }

    /// The choose-mode screen's header, if not the module's default
    fn choose_mode_header() -> Option<&'static str> {
        None
    }

    /// The choose-mode screen's subtitle, if not the default
    fn choose_mode_subtitle() -> Option<&'static str> {
        None
    }

    /// A custom element (with a `mode` property) shown in a choose-mode option while its
    /// image can't be loaded
    fn choose_mode_fallback_element() -> Option<&'static str> {
        None
    }

    /// get self as a Body
    fn as_body(&self) -> Body;

    /// is complete
    fn is_complete(&self) -> bool;

    /// is legacy
    fn is_legacy() -> bool {
        false
    }

    /// should wait for manual phase change to Init
    fn has_preload() -> bool {
        false
    }

    /// get the kind from the type itself
    fn kind() -> super::ModuleKind;

    /// given a Mode, get a new Self
    /// will usually populate an inner .content
    fn new_with_mode_and_theme(mode: Mode, theme_id: ThemeId) -> Self;

    /// Fetch the mode for this module
    fn mode(&self) -> Option<Mode>;

    /// requires an additional step of choosing the mode
    fn requires_choose_mode(&self) -> bool;

    /// Get the current theme
    fn get_theme(&self) -> Option<ThemeId>;

    /// Set the current theme
    fn set_theme(&mut self, theme_id: ThemeId);

    /// Set editor state step
    fn set_editor_state_step(&mut self, step: Step);
    /// Set editor state steps completed
    fn set_editor_state_steps_completed(&mut self, steps_completed: HashSet<Step>);
    /// Get editor state step
    fn get_editor_state_step(&self) -> Option<Step>;
    /// Get editor state steps completed
    fn get_editor_state_steps_completed(&self) -> Option<HashSet<Step>>;
    /// Insert a completed step
    fn insert_editor_state_step_completed(&mut self, step: Step) {
        if let Some(mut steps_completed) = self.get_editor_state_steps_completed() {
            steps_completed.insert(step);
            self.set_editor_state_steps_completed(steps_completed);
        }
    }

    /// Convert this inner data to a Body wrapper of a specific kind
    fn convert_to_body(&self, kind: ModuleKind) -> Result<Body, &'static str> {
        match kind {
            ModuleKind::Memory => Ok(Body::MemoryGame(self.convert_to_memory()?)),
            ModuleKind::Matching => Ok(Body::Matching(self.convert_to_matching()?)),
            ModuleKind::Flashcards => Ok(Body::Flashcards(self.convert_to_flashcards()?)),
            ModuleKind::CardQuiz => Ok(Body::CardQuiz(self.convert_to_card_quiz()?)),
            ModuleKind::Poster => Ok(Body::Poster(self.convert_to_poster()?)),
            ModuleKind::Video => Ok(Body::Video(self.convert_to_video()?)),
            ModuleKind::Embed => Ok(Body::Embed(self.convert_to_embed()?)),
            ModuleKind::TappingBoard => Ok(Body::TappingBoard(self.convert_to_tapping_board()?)),
            ModuleKind::DragDrop => Ok(Body::DragDrop(self.convert_to_drag_drop()?)),
            ModuleKind::Cover => Ok(Body::Cover(self.convert_to_cover()?)),
            ModuleKind::ResourceCover => Ok(Body::ResourceCover(self.convert_to_resource_cover()?)),
            ModuleKind::FindAnswer => Ok(Body::FindAnswer(self.convert_to_find_answer()?)),
            ModuleKind::Tracing => Ok(Body::Tracing(self.convert_to_tracing()?)),
            ModuleKind::WordPuzzles => Ok(Body::WordPuzzles(self.convert_to_word_puzzles()?)),
            ModuleKind::HtmlPackage => Ok(Body::HtmlPackage(self.convert_to_html_package()?)),
            ModuleKind::AlefBetWheel => Ok(Body::AlefBetWheel(self.convert_to_alef_bet_wheel()?)),
            ModuleKind::ShoreshWheel => Ok(Body::ShoreshWheel(self.convert_to_shoresh_wheel()?)),
            ModuleKind::DigSite => Ok(Body::DigSite(self.convert_to_dig_site()?)),
            ModuleKind::SayIt => Ok(Body::SayIt(self.convert_to_say_it()?)),
            ModuleKind::Legacy => Ok(Body::Legacy(self.convert_to_legacy()?)),
        }
    }
}

/// These will all error by default.
/// Modules that can be converted between eachother must override
/// The relevant methods
pub trait BodyConvert {
    /// Get a list of valid conversion targets
    fn convertable_list() -> Vec<ModuleKind> {
        Vec::new()
    }
    /// Memory game
    fn convert_to_memory(&self) -> Result<memory::ModuleData, &'static str> {
        Err("cannot convert to memory game!")
    }
    /// Matching
    fn convert_to_matching(&self) -> Result<matching::ModuleData, &'static str> {
        Err("cannot convert to matching!")
    }
    /// Flashcards
    fn convert_to_flashcards(&self) -> Result<flashcards::ModuleData, &'static str> {
        Err("cannot convert to matching!")
    }
    /// Quiz game
    fn convert_to_card_quiz(&self) -> Result<card_quiz::ModuleData, &'static str> {
        Err("cannot convert to quiz game!")
    }
    /// Talking Poster
    fn convert_to_poster(&self) -> Result<poster::ModuleData, &'static str> {
        Err("cannot convert to talking poster!")
    }
    /// Listen & Learn
    fn convert_to_tapping_board(&self) -> Result<tapping_board::ModuleData, &'static str> {
        Err("cannot convert to Listen & Learn!")
    }
    /// Drag & Drop
    fn convert_to_drag_drop(&self) -> Result<drag_drop::ModuleData, &'static str> {
        Err("cannot convert to drag & drop!")
    }
    /// Cover
    fn convert_to_cover(&self) -> Result<cover::ModuleData, &'static str> {
        Err("cannot convert to cover!")
    }
    /// Resource Cover
    fn convert_to_resource_cover(&self) -> Result<resource_cover::ModuleData, &'static str> {
        Err("cannot convert to resource cover!")
    }
    /// Resource Cover
    fn convert_to_find_answer(&self) -> Result<find_answer::ModuleData, &'static str> {
        Err("cannot convert to answer this!")
    }
    /// Tracing
    fn convert_to_tracing(&self) -> Result<tracing::ModuleData, &'static str> {
        Err("cannot convert to tracing!")
    }
    /// Word Puzzles
    fn convert_to_word_puzzles(&self) -> Result<word_puzzles::ModuleData, &'static str> {
        Err("cannot convert to word puzzles!")
    }
    /// Alef-Bet Wheel
    fn convert_to_alef_bet_wheel(&self) -> Result<alef_bet_wheel::ModuleData, &'static str> {
        Err("cannot convert to Alef-Bet Wheel!")
    }
    /// Shoresh Wheel
    fn convert_to_shoresh_wheel(&self) -> Result<shoresh_wheel::ModuleData, &'static str> {
        Err("cannot convert to Shoresh Wheel!")
    }
    /// Dig Site
    fn convert_to_dig_site(&self) -> Result<dig_site::ModuleData, &'static str> {
        Err("cannot convert to dig site!")
    }
    /// Say It
    fn convert_to_say_it(&self) -> Result<say_it::ModuleData, &'static str> {
        Err("cannot convert to say it!")
    }
    /// Custom Activity
    fn convert_to_html_package(&self) -> Result<html_package::ModuleData, &'static str> {
        Err("cannot convert to custom activity!")
    }
    /// Video
    fn convert_to_video(&self) -> Result<video::ModuleData, &'static str> {
        Err("cannot convert to video!")
    }
    /// Embed
    fn convert_to_embed(&self) -> Result<embed::ModuleData, &'static str> {
        Err("cannot convert to embed!")
    }
    /// Legacy
    fn convert_to_legacy(&self) -> Result<legacy::ModuleData, &'static str> {
        Err("cannot convert to legacy!")
    }
}

/// Extenstion trait for modes
pub trait ModeExt: Copy + Default + PartialEq + Eq + Hash {
    /// get a list of all the modes
    /// (becomes the default in Choose page, which can be overriden in BodyExt)
    fn get_list() -> Vec<Self>;

    /// get the mode itself as a string id
    fn as_str_id(&self) -> &'static str;
    /// for headers, labels, etc.
    fn label(&self) -> &'static str;

    /// Image tag filters for search
    /// The actual ImageTag enum variants are in components
    fn image_tag_filters(&self) -> Option<Vec<i16>> {
        None
    }

    /// Image tag priorities for search
    /// The actual ImageTag enum variants are in components
    fn image_tag_priorities(&self) -> Option<Vec<i16>> {
        None
    }
}

/// impl ModeExt for empty modes
/// this is a special case and should only be used
/// where the module genuinely ignores the mode
/// one example is the Cover module
impl ModeExt for () {
    fn get_list() -> Vec<Self> {
        vec![]
    }

    fn as_str_id(&self) -> &'static str {
        ""
    }

    fn label(&self) -> &'static str {
        ""
    }
}

impl Body {
    /// Gets this body's related [`ModuleKind`](super::ModuleKind)
    pub fn kind(&self) -> super::ModuleKind {
        match self {
            Self::Cover(_) => super::ModuleKind::Cover,
            Self::ResourceCover(_) => super::ModuleKind::ResourceCover,
            Self::MemoryGame(_) => super::ModuleKind::Memory,
            Self::Flashcards(_) => super::ModuleKind::Flashcards,
            Self::CardQuiz(_) => super::ModuleKind::CardQuiz,
            Self::Matching(_) => super::ModuleKind::Matching,
            Self::Poster(_) => super::ModuleKind::Poster,
            Self::Video(_) => super::ModuleKind::Video,
            Self::Embed(_) => super::ModuleKind::Embed,
            Self::TappingBoard(_) => super::ModuleKind::TappingBoard,
            Self::DragDrop(_) => super::ModuleKind::DragDrop,
            Self::FindAnswer(_) => super::ModuleKind::FindAnswer,
            Self::Tracing(_) => super::ModuleKind::Tracing,
            Self::WordPuzzles(_) => super::ModuleKind::WordPuzzles,
            Self::HtmlPackage(_) => super::ModuleKind::HtmlPackage,
            Self::AlefBetWheel(_) => super::ModuleKind::AlefBetWheel,
            Self::ShoreshWheel(_) => super::ModuleKind::ShoreshWheel,
            Self::DigSite(_) => super::ModuleKind::DigSite,
            Self::SayIt(_) => super::ModuleKind::SayIt,
            Self::Legacy(_) => super::ModuleKind::Legacy,
        }
    }
}

/* The following are things which are often used by multiple modules */

/// Generic editor state which must be preserved between sessions
/// Although these are saved to the db, they aren't relevant for playback
#[derive(Clone, Default, Serialize, Deserialize, Debug)]
pub struct EditorState<STEP>
where
    STEP: StepExt,
{
    /// the current step
    pub step: STEP,

    /// the completed steps
    pub steps_completed: HashSet<STEP>,
}

/// This extension trait makes it possible to keep the Step
/// functionality generic and at a higher level than the module itself
pub trait StepExt: Clone + Copy + Default + PartialEq + Eq + Hash + Debug + Unpin {
    /// Get the next step from current step
    fn next(&self) -> Option<Self>;
    /// Get the step as a number
    fn as_number(&self) -> usize;
    /// Label to display (will be localized)
    fn label(&self) -> &'static str;
    /// List of all available steps
    fn get_list() -> Vec<Self>;
    /// Get the step which is synonymous with "preview"
    /// TODO: this could probably be derived as a combo
    /// of get_list() and next() (i.e. the first step to return None)
    fn get_preview() -> Self;
    /// Auto-implemented, check whether current step is "preview"
    fn is_preview(&self) -> bool {
        *self == Self::get_preview()
    }
}

/// impl StepExt for empty steps
/// this is a special case and should only be used
/// where the module genuinely ignores the step
/// one example is the Legacy module
impl StepExt for () {
    fn next(&self) -> Option<Self> {
        None
    }
    fn as_number(&self) -> usize {
        0
    }
    fn label(&self) -> &'static str {
        ""
    }
    fn get_list() -> Vec<Self> {
        Vec::new()
    }
    fn get_preview() -> Self {
        ()
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, Eq, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Audio
pub struct Audio {
    /// The Audio Id
    pub id: AudioId,
    /// The Media Library
    pub lib: MediaLibrary,
}

/// Module-specific assistance during play.
#[derive(Clone, Default, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ModuleAssist {
    /// Text displayed in banner
    pub text: Option<String>,
    /// Audio played on module start
    pub audio: Option<Audio>,
    /// Whether to always show module assistance
    ///
    /// This will override the default module assist behavior.
    ///
    /// Note: This value will never be persisted in the backend.
    #[serde(default)]
    #[cfg_attr(feature = "backend", serde(skip))]
    pub always_show: bool,
}

impl ModuleAssist {
    /// Create a new ModuleAssist instance which doesn't override module assist behavior
    pub fn new(text: Option<String>, audio: Option<Audio>) -> Self {
        Self {
            text,
            audio,
            ..Default::default()
        }
    }

    /// Override default module assist behavior
    pub fn always_show(mut self) -> Self {
        self.always_show = true;
        self
    }

    /// Whether the instructions actually have either text or audio content set
    pub fn has_content(&self) -> bool {
        self.text.is_some() || self.audio.is_some()
    }
}

/// Type of assistance to be shown. This is only set during play and should never be
/// persisted to the database.
#[derive(Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum ModuleAssistType {
    /// Instructions to be shown when an activity starts
    Instructions,
    /// Feedback to be shown at the end of an activity
    Feedback,
    /// Replayable activity-specific assistance.
    InActivity,
}

impl ModuleAssistType {
    /// Whether this variant is `Instructions`
    pub fn is_instructions(&self) -> bool {
        matches!(self, Self::Instructions)
    }

    /// Whether this variant is `Feedback`
    pub fn is_feedback(&self) -> bool {
        matches!(self, Self::Feedback)
    }

    /// Whether this variant is `InActivity`
    pub fn is_in_activity(&self) -> bool {
        matches!(self, Self::InActivity)
    }
}

#[derive(Clone, Serialize, Deserialize, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Background
pub enum Background {
    /// Color
    #[cfg_attr(
        feature = "ts",
        ts(type = "{ r: number, g: number, b: number, a: number } | null")
    )]
    Color(Option<rgb::RGBA8>),
    /// Any other image
    Image(Image),
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Images need id and lib
pub struct Image {
    /// The Image Id
    pub id: ImageId,
    /// The MediaLibrary
    pub lib: MediaLibrary,
    /// The stored file kind. Defaults to PNG for older module data.
    #[serde(default)]
    pub kind: ImageFileKind,
}

#[derive(Clone, Default, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Vector of 2 floats
pub struct Vec2(pub [f64; 2]);

impl From<(f64, f64)> for Vec2 {
    fn from((x, y): (f64, f64)) -> Self {
        Self([x, y])
    }
}

impl From<Vec2> for (f64, f64) {
    fn from(v: Vec2) -> Self {
        (v.0[0], v.0[1])
    }
}

#[derive(Clone, Default, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Vector of 3 floats
pub struct Vec3(pub [f64; 3]);

impl From<(f64, f64, f64)> for Vec3 {
    fn from((x, y, z): (f64, f64, f64)) -> Self {
        Self([x, y, z])
    }
}

impl From<Vec3> for (f64, f64, f64) {
    fn from(v: Vec3) -> Self {
        (v.0[0], v.0[1], v.0[2])
    }
}

#[derive(Clone, Default, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Vector of 4 floats, also used as a Quaternion
pub struct Vec4(pub [f64; 4]);

impl From<(f64, f64, f64, f64)> for Vec4 {
    fn from((x, y, z, w): (f64, f64, f64, f64)) -> Self {
        Self([x, y, z, w])
    }
}

impl From<Vec4> for (f64, f64, f64, f64) {
    fn from(v: Vec4) -> Self {
        (v.0[0], v.0[1], v.0[2], v.0[3])
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
/// Visual Transform
pub struct Transform {
    /// Translation
    pub translation: Vec3,
    /// Rotation Quaternion
    pub rotation: Vec4,
    /// Scale for each axis
    pub scale: Vec3,
    /// Origin
    pub origin: Vec3,
}

impl Transform {
    /// Create a new Transform
    pub fn identity() -> Self {
        Self {
            translation: Vec3([0.0, 0.0, 0.0]),
            rotation: Vec4([0.0, 0.0, 0.0, 1.0]),
            scale: Vec3([1.0, 1.0, 1.0]),
            origin: Vec3([0.0, 0.0, 0.0]),
        }
    }
}

impl Default for Transform {
    fn default() -> Self {
        Self::identity()
    }
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, EnumIs)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum HoverAnimation {
    Grow,
    Tilt,
    Buzz,
}

impl fmt::Display for HoverAnimation {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let str = match self {
            HoverAnimation::Grow => "Grow",
            HoverAnimation::Tilt => "Tilt",
            HoverAnimation::Buzz => "Buzz",
        };
        write!(f, "{str}")
    }
}

impl HoverAnimation {
    pub fn as_str(&self) -> &'static str {
        match self {
            HoverAnimation::Grow => "grow",
            HoverAnimation::Tilt => "tilt",
            HoverAnimation::Buzz => "buzz",
        }
    }
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, EnumIs)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum StickerHidden {
    OnClick(ShowHideAnimation),
    UntilClick(ShowHideAnimation),
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, EnumIs, EnumIter, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub enum ShowHideAnimation {
    #[default]
    Appear,
    FadeInTop,
    FadeInBottom,
    FadeInLeft,
    FadeInRight,
}

impl fmt::Display for ShowHideAnimation {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "{}",
            match self {
                ShowHideAnimation::Appear => "appear",
                ShowHideAnimation::FadeInTop => "Top",
                ShowHideAnimation::FadeInBottom => "Bottom",
                ShowHideAnimation::FadeInLeft => "Left",
                ShowHideAnimation::FadeInRight => "Right",
            }
        )
    }
}

impl ShowHideAnimation {
    pub fn as_str(&self) -> &'static str {
        match self {
            ShowHideAnimation::Appear => "appear",
            ShowHideAnimation::FadeInTop => "fade-in-top",
            ShowHideAnimation::FadeInBottom => "fade-in-bottom",
            ShowHideAnimation::FadeInLeft => "fade-in-left",
            ShowHideAnimation::FadeInRight => "fade-in-right",
        }
    }
}

/// Theme Ids. Used in various modules
/// See the frontend extension trait for more info
#[derive(Clone, Copy, Eq, PartialEq, Serialize, Deserialize, Debug, EnumIter, IntoStaticStr)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[repr(i16)]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[allow(missing_docs)]
#[strum(serialize_all = "kebab-case")]
pub enum ThemeId {
    Blank,
    Jigzi,
    JigziGreen,
    JigziBlue,
    JigziRed,
    Chalkboard,
    Iml,
    HebrewReading,
    MyNotebook,
    BackToSchool,
    BackToSchoolYouth,
    MyWorkspace,
    Comix,
    Surreal,
    Abstract,
    Denim,
    HappyBrush,
    Graffiti,
    JewishText,
    NumberGames,
    WonderLab,
    ShabbatShalom,
    RoshHashana,
    RoshHashanah,
    AppleWithHoney,
    Pomegranate,
    YomKippur,
    HappySukkot,
    Sukkot,
    #[strum(serialize = "tubishvat")]
    TuBishvat,
    IlluminatingHanukkah,
    Chanukah,
    ChanukahLights,
    Purim,
    PurimFeast,
    PurimSweets,
    HappyPassover,
    #[strum(serialize = "passover-matza")]
    PassoveMatza,
    PassoverSeder,
    LagBaOmer,
    HappyShavuot,
    ShavuotDishes,
    ShavuotFields,
    OurIsrael,
    Israel,
    JerusalemCity,
    JerusalemWall,
    NoahsArk,
    GardenOfEden,
    JewishStories,
    LovelySpring,
    Spring,
    Flowers,
    Nature,
    SillyMonsters,
    DinoGames,
    WatermelonSummer,
    SummerPool,
    ExcitingFall,
    Autumn,
    WinterSnow,
    IceAge,
    LostInSpace,
    Space,
    Camping,
    HappyBirthday,
    #[strum(serialize = "valentine_s-day")]
    Valentine,
    Jungle,
    OurPlanet,
    Theater,
    Sport,
    Travel,
}

impl Default for ThemeId {
    fn default() -> Self {
        Self::Blank
    }
}
