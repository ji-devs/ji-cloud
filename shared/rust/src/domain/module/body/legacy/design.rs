pub use super::*;
use serde::{Deserialize, Serialize};
use serde_with::skip_serializing_none;

#[derive(Serialize, Deserialize, Debug, Clone, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Design {
    /// Background layer
    pub bgs: Vec<String>,

    /// Stickers layer
    pub stickers: Vec<Sticker>,
}

#[skip_serializing_none]
#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS), ts(rename = "LegacyDesignSticker"))]
pub struct Sticker {
    pub filename: String,
    pub transform_matrix: [f64; 16],
    /// hide and hide_toggle are mapped from the top sections
    /// in "Houdini": HideOnTap, ShowOnTap, and ToggleOnTap
    /// start out hidden
    pub hide: bool,
    /// toggle hidden state
    #[cfg_attr(feature = "ts", ts(optional))]
    pub hide_toggle: Option<HideToggle>,

    /// animation options are mapped from the bottom animation section
    #[cfg_attr(feature = "ts", ts(optional))]
    pub animation: Option<Animation>,
    // associated audio
    #[cfg_attr(feature = "ts", ts(optional))]
    pub audio_filename: Option<String>,

    /// override the size
    #[cfg_attr(feature = "ts", ts(optional))]
    pub override_size: Option<(f64, f64)>,

    /// the original sticker kind
    /// ideally we'd ditch this
    /// but it's helpful for debugging
    pub kind: StickerKind,
}

#[derive(Serialize, Deserialize, PartialEq, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum StickerKind {
    Background,
    Animation,
    Image,
    Text(Option<String>),
}

#[derive(Serialize, Deserialize, PartialEq, Debug, Clone, Copy)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "snake_case")]
pub enum HideToggle {
    /// only let the toggle fire once
    Once,
    /// let the toggle fire indefinitely
    Always,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct Animation {
    /// do not let the animation loop
    pub once: bool,
    /// wait for tap before playing
    pub tap: bool,
}
