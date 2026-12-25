//! Types for "Generate with AI" in the image picker: a creator describes a picture, gets a few
//! options and keeps one in their own image library.

use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use strum_macros::{Display, EnumIter, EnumString};
use uuid::Uuid;

use super::ImageId;
use crate::api::endpoints::PathPart;

/// Longest description, in characters
pub const MAX_GENERATE_PROMPT_CHARS: usize = 1000;
/// How many options one generation makes
pub const GENERATE_OPTION_COUNT: u8 = 4;

/// The ID of one generation (one description and its options)
#[derive(Copy, Clone, Debug, Eq, PartialEq, Hash, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageGenerationId(pub Uuid);

impl PathPart for ImageGenerationId {
    fn get_path_string(&self) -> String {
        self.0.to_string()
    }
}

/// How the picture is drawn
#[derive(
    Copy, Clone, Debug, Eq, PartialEq, Serialize, Deserialize, Display, EnumIter, EnumString,
)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
#[strum(serialize_all = "camelCase")]
pub enum ImageGenerationStyle {
    /// Cartoon
    Cartoon,
    /// Illustration
    Illustration,
    /// Photo
    Photo,
    /// Black outlines to color in
    ColoringPage,
    /// Clip art
    ClipArt,
    /// A repeating pattern
    Pattern,
    /// Watercolor
    Watercolor,
}

impl ImageGenerationStyle {
    /// The styles offered for images
    pub const IMAGE: [Self; 5] = [
        Self::Cartoon,
        Self::Illustration,
        Self::Photo,
        Self::ColoringPage,
        Self::ClipArt,
    ];
    /// The styles offered for backgrounds
    pub const BACKGROUND: [Self; 5] = [
        Self::Cartoon,
        Self::Illustration,
        Self::Photo,
        Self::Pattern,
        Self::Watercolor,
    ];

    /// The words people read
    #[must_use]
    pub const fn label(self) -> &'static str {
        match self {
            Self::Cartoon => "Cartoon",
            Self::Illustration => "Illustration",
            Self::Photo => "Photo",
            Self::ColoringPage => "Coloring page",
            Self::ClipArt => "Clip art",
            Self::Pattern => "Pattern",
            Self::Watercolor => "Watercolor",
        }
    }
}

/// What the picture is for, which also decides its shape
#[derive(Copy, Clone, Debug, Eq, PartialEq, Serialize, Deserialize, Display, EnumString)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
#[strum(serialize_all = "camelCase")]
pub enum ImageGenerationShape {
    /// A 1:1 image
    Square,
    /// A 16:9 image
    Wide,
    /// A 3:4 image
    Tall,
    /// A full-screen 16:9 background
    Background,
}

impl ImageGenerationShape {
    /// The shapes offered for images; a background has only its own
    pub const IMAGE: [Self; 3] = [Self::Square, Self::Wide, Self::Tall];

    /// The words people read
    #[must_use]
    pub const fn label(self) -> &'static str {
        match self {
            Self::Square => "Square",
            Self::Wide => "Wide",
            Self::Tall => "Tall",
            Self::Background => "16:9",
        }
    }
}

/// The Recraft models an admin can choose between for new pictures
#[derive(Copy, Clone, Debug, Default, Eq, PartialEq, Serialize, Deserialize, EnumIter)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum ImageGenerationModel {
    /// Recraft V4.1
    #[default]
    Standard = 0,
    /// Recraft V4.1 Flash V2: cheaper drafts
    Fast = 1,
    /// Recraft V4.1 Pro: twice the resolution
    Pro = 2,
}

impl ImageGenerationModel {
    /// Recraft's name for the model
    #[must_use]
    pub const fn id(self) -> &'static str {
        match self {
            Self::Standard => "recraftv4_1",
            Self::Fast => "recraftv4_1_flash_v2",
            Self::Pro => "recraftv4_1_pro",
        }
    }

    /// The listed price of one picture, in micro-dollars, from
    /// <https://www.recraft.ai/docs/api-reference/pricing> (checked 2026-12-24)
    #[must_use]
    pub const fn price_micro_usd(self) -> i64 {
        match self {
            Self::Standard => 35_000,
            Self::Fast => 7_000,
            Self::Pro => 210_000,
        }
    }
}

make_path_parts!(ImageGenerationPath => "/v1/user/me/image-generation");

/// Request to generate pictures
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageGenerateRequest {
    /// The creator's description, at most [`MAX_GENERATE_PROMPT_CHARS`]
    pub prompt: String,
    /// How it's drawn
    pub style: ImageGenerationStyle,
    /// Its shape
    pub shape: ImageGenerationShape,
    /// Whether its background is removed
    pub transparent: bool,
}

/// The options made. They last about a day; the one used is copied to the creator's library.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct ImageGenerateResponse {
    /// The generation
    pub id: ImageGenerationId,
    /// The URL of each option (at least one, at most [`GENERATE_OPTION_COUNT`])
    pub options: Vec<String>,
}

/// Query for the creator's generated pictures
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct GeneratedImageListQuery {
    /// Only the pictures whose description contains this
    #[serde(default)]
    pub q: String,
}

/// The creator's generated pictures, newest first
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct GeneratedImageListResponse {
    /// Their IDs in the user image library (always PNG)
    pub images: Vec<ImageId>,
}

make_path_parts!(ImageGenerationUsePath => "/v1/user/me/image-generation/{}/use" => ImageGenerationId);

/// Request to keep one option
#[derive(Clone, Debug, Serialize, Deserialize)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct ImageGenerationUseRequest {
    /// Its position in [`ImageGenerateResponse::options`]
    pub option: usize,
}
