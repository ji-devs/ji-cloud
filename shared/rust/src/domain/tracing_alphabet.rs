//! Types for tracing alphabets: languages added by teachers for the Tracing module and shared
//! with every teacher.

use crate::{
    api::endpoints::PathPart,
    domain::{
        jig::TextDirection,
        module::body::tracing::{
            validate_label, validate_lane_width, validate_strokes, Guide, LetterCase, Stroke,
            ValidationError, DEFAULT_LANE_WIDTH,
        },
        user::UserId,
    },
};
use chrono::{DateTime, Utc};
use macros::make_path_parts;
use serde::{Deserialize, Serialize};
use std::fmt;

wrap_uuid! {
    /// Wrapper type around [`Uuid`](uuid::Uuid), represents the ID of a tracing alphabet.
    pub struct TracingAlphabetId
}

/// Longest alphabet name, in characters
pub const MAX_ALPHABET_NAME_CHARS: usize = 40;
/// Most glyphs one alphabet can hold
pub const MAX_ALPHABET_GLYPHS: usize = 200;
/// Largest outline path, in bytes
pub const MAX_OUTLINE_BYTES: usize = 20 * 1024;

/// Where an alphabet's letters came from.
#[derive(Serialize, Deserialize, Copy, Clone, Debug, PartialEq, Eq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
#[cfg_attr(feature = "backend", derive(sqlx::Type))]
#[repr(i16)]
pub enum AlphabetSource {
    /// Outlines read from a font file in the browser
    Font = 0,
    /// Letter pictures uploaded by the teacher
    Pictures = 1,
}

/// A full alphabet, with its glyphs.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabet {
    /// The alphabet's id
    pub id: TracingAlphabetId,
    /// "Russian"; unique (ignoring case) among visible alphabets
    pub name: String,
    /// Writing direction
    pub direction: TextDirection,
    /// Font or pictures
    pub source: AlphabetSource,
    /// Whether the alphabet has upper and lower case
    pub has_case: bool,
    /// The glyphs, in order
    pub glyphs: Vec<TracingGlyph>,
    /// Who added it
    pub created_by: UserId,
    /// Hidden by an admin
    pub hidden: bool,
    /// When it was added
    pub created_at: DateTime<Utc>,
    /// When it was last changed
    pub updated_at: DateTime<Utc>,
}

impl TracingAlphabet {
    /// Glyphs that have strokes
    pub fn ready_count(&self) -> usize {
        self.glyphs.iter().filter(|g| g.is_ready()).count()
    }
}

/// One glyph of an alphabet.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingGlyph {
    /// The character, or a name for pictures
    pub label: String,
    /// Position in the alphabet
    pub order: u16,
    /// Upper or lower case, for alphabets with case
    pub case: Option<LetterCase>,
    /// Outline from the font, or a picture
    pub guide: Guide,
    /// Empty = not ready yet
    pub strokes: Vec<Stroke>,
    /// Lane width in glyph units
    pub lane_width: f32,
}

impl TracingGlyph {
    /// Whether strokes have been drawn for this glyph
    pub fn is_ready(&self) -> bool {
        !self.strokes.is_empty()
    }
}

/// One row of the alphabet list.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabetSummary {
    /// The alphabet's id
    pub id: TracingAlphabetId,
    /// Name
    pub name: String,
    /// Writing direction
    pub direction: TextDirection,
    /// Whether the alphabet has upper and lower case
    pub has_case: bool,
    /// Number of glyphs
    pub glyph_count: u16,
    /// Number of glyphs with strokes
    pub ready_count: u16,
    /// Who added it
    pub created_by: UserId,
    /// Whether the current user can edit it
    pub can_edit: bool,
    /// Hidden by an admin (only admins see hidden alphabets)
    pub hidden: bool,
}

make_path_parts!(TracingAlphabetListPath => "/v1/tracing-alphabet");

/// Query for listing alphabets.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabetListQuery {
    /// Include hidden alphabets (admins only; ignored for everyone else)
    #[serde(default)]
    pub include_hidden: bool,
}

/// Response for listing alphabets.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabetListResponse {
    /// The alphabets, by name
    pub alphabets: Vec<TracingAlphabetSummary>,
}

make_path_parts!(TracingAlphabetGetPath => "/v1/tracing-alphabet/{}" => TracingAlphabetId);

/// Response for getting one alphabet.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabetResponse {
    /// The alphabet
    pub alphabet: TracingAlphabet,
    /// Whether the current user can edit it
    pub can_edit: bool,
}

make_path_parts!(TracingAlphabetCreatePath => "/v1/tracing-alphabet");

/// A glyph sent when creating an alphabet. Its order is its position in the list.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingGlyphCreate {
    /// The character, or a name for pictures
    pub label: String,
    /// Upper or lower case, for alphabets with case
    #[serde(default)]
    pub case: Option<LetterCase>,
    /// Outline from the font, or a picture
    pub guide: Guide,
    /// Lane width in glyph units
    #[serde(default = "default_lane_width")]
    pub lane_width: f32,
}

fn default_lane_width() -> f32 {
    DEFAULT_LANE_WIDTH
}

/// Request to create an alphabet. Glyphs start with no strokes.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabetCreateRequest {
    /// Name
    pub name: String,
    /// Writing direction
    pub direction: TextDirection,
    /// Font or pictures
    pub source: AlphabetSource,
    /// Whether the alphabet has upper and lower case
    pub has_case: bool,
    /// The glyphs, in order
    pub glyphs: Vec<TracingGlyphCreate>,
}

make_path_parts!(TracingAlphabetUpdatePath => "/v1/tracing-alphabet/{}" => TracingAlphabetId);

/// Request to change an alphabet. `None` fields are left as they are.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingAlphabetUpdateRequest {
    /// Name
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub name: Option<String>,
    /// Writing direction
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub direction: Option<TextDirection>,
    /// Whether the alphabet has upper and lower case
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[cfg_attr(feature = "ts", ts(optional))]
    pub has_case: Option<bool>,
}

make_path_parts!(TracingGlyphUpdatePath => "/v1/tracing-alphabet/{}/glyph/{}" => TracingAlphabetId, u16);

/// Request to set one glyph's strokes. Empty strokes mark the glyph as not ready.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[cfg_attr(feature = "ts", derive(ts_rs::TS))]
pub struct TracingGlyphUpdateRequest {
    /// The strokes, in order
    pub strokes: Vec<Stroke>,
    /// Lane width in glyph units
    pub lane_width: f32,
}

make_path_parts!(TracingAlphabetDeletePath => "/v1/tracing-alphabet/{}" => TracingAlphabetId);

make_path_parts!(TracingAlphabetHidePath => "/v1/tracing-alphabet/{}/hide" => TracingAlphabetId);

make_path_parts!(TracingAlphabetUnhidePath => "/v1/tracing-alphabet/{}/unhide" => TracingAlphabetId);

/// Why an alphabet request is not valid.
#[derive(Clone, Debug, PartialEq)]
pub enum AlphabetValidationError {
    /// Name is empty or too long
    Name,
    /// No glyphs, or more than [`MAX_ALPHABET_GLYPHS`]
    GlyphCount,
    /// An outline is larger than [`MAX_OUTLINE_BYTES`]
    OutlineTooLarge {
        /// index of the glyph
        glyph: usize,
    },
    /// A glyph failed the shared item rules
    Glyph {
        /// index of the glyph
        glyph: usize,
        /// the rule it failed
        error: ValidationError,
    },
}

impl fmt::Display for AlphabetValidationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Name => write!(f, "name must be 1 to {MAX_ALPHABET_NAME_CHARS} characters"),
            Self::GlyphCount => write!(f, "an alphabet needs 1 to {MAX_ALPHABET_GLYPHS} letters"),
            Self::OutlineTooLarge { glyph } => {
                write!(f, "letter {}: outline is too large", glyph + 1)
            }
            Self::Glyph { glyph, error } => write!(f, "letter {}: {error}", glyph + 1),
        }
    }
}

impl std::error::Error for AlphabetValidationError {}

/// An alphabet name is not blank and at most [`MAX_ALPHABET_NAME_CHARS`] characters (counted
/// untrimmed, as stored).
pub fn validate_alphabet_name(name: &str) -> Result<(), AlphabetValidationError> {
    if name.trim().is_empty() || name.chars().count() > MAX_ALPHABET_NAME_CHARS {
        Err(AlphabetValidationError::Name)
    } else {
        Ok(())
    }
}

fn validate_guide(index: usize, guide: &Guide) -> Result<(), AlphabetValidationError> {
    match guide {
        Guide::Outline(path) if path.len() > MAX_OUTLINE_BYTES => {
            Err(AlphabetValidationError::OutlineTooLarge { glyph: index })
        }
        _ => Ok(()),
    }
}

impl TracingAlphabetCreateRequest {
    /// Check the name, glyph count, labels, lane widths and outline sizes.
    pub fn validate(&self) -> Result<(), AlphabetValidationError> {
        validate_alphabet_name(&self.name)?;
        if self.glyphs.is_empty() || self.glyphs.len() > MAX_ALPHABET_GLYPHS {
            return Err(AlphabetValidationError::GlyphCount);
        }
        for (index, glyph) in self.glyphs.iter().enumerate() {
            validate_label(&glyph.label)
                .and_then(|_| validate_lane_width(glyph.lane_width))
                .map_err(|error| AlphabetValidationError::Glyph {
                    glyph: index,
                    error,
                })?;
            validate_guide(index, &glyph.guide)?;
        }
        Ok(())
    }
}

impl TracingGlyphUpdateRequest {
    /// Check the strokes (when there are any) and the lane width.
    pub fn validate(&self, index: usize) -> Result<(), AlphabetValidationError> {
        let result = validate_lane_width(self.lane_width).and_then(|_| {
            if self.strokes.is_empty() {
                Ok(())
            } else {
                validate_strokes(&self.strokes)
            }
        });
        result.map_err(|error| AlphabetValidationError::Glyph {
            glyph: index,
            error,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(name: &str, glyphs: usize) -> TracingAlphabetCreateRequest {
        TracingAlphabetCreateRequest {
            name: name.to_string(),
            direction: TextDirection::LeftToRight,
            source: AlphabetSource::Font,
            has_case: false,
            glyphs: (0..glyphs)
                .map(|i| TracingGlyphCreate {
                    label: format!("{i}"),
                    case: None,
                    guide: Guide::Outline("M0 0 L10 10".into()),
                    lane_width: DEFAULT_LANE_WIDTH,
                })
                .collect(),
        }
    }

    #[test]
    fn create_validation() {
        assert_eq!(request("Russian", 33).validate(), Ok(()));
        assert_eq!(
            request(" ", 33).validate(),
            Err(AlphabetValidationError::Name)
        );
        assert_eq!(
            request(&"x".repeat(41), 33).validate(),
            Err(AlphabetValidationError::Name)
        );
        assert_eq!(
            request(&format!("{}Russian{}", " ".repeat(20), " ".repeat(20)), 33).validate(),
            Err(AlphabetValidationError::Name)
        );
        assert_eq!(
            request("Russian", 0).validate(),
            Err(AlphabetValidationError::GlyphCount)
        );
        assert_eq!(
            request("Russian", 201).validate(),
            Err(AlphabetValidationError::GlyphCount)
        );
        let mut big = request("Russian", 1);
        big.glyphs[0].guide = Guide::Outline("M".repeat(MAX_OUTLINE_BYTES + 1));
        assert_eq!(
            big.validate(),
            Err(AlphabetValidationError::OutlineTooLarge { glyph: 0 })
        );
    }

    #[test]
    fn glyph_update_validation() {
        let empty = TracingGlyphUpdateRequest {
            strokes: vec![],
            lane_width: 160.0,
        };
        assert_eq!(empty.validate(0), Ok(()));
        let bad = TracingGlyphUpdateRequest {
            strokes: vec![Stroke::new("M1 1")],
            lane_width: 160.0,
        };
        assert!(bad.validate(2).is_err());
    }
}
