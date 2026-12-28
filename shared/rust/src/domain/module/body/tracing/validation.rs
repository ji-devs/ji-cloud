//! Validation rules for tracing items and strokes, shared by the editor and the API.

use super::{
    path::{parse_path, PathError, Point},
    Stroke, TraceItem, GLYPH_BOX, MAX_LANE_WIDTH, MIN_LANE_WIDTH,
};
use std::fmt;

/// Most strokes one item can have
pub const MAX_STROKES_PER_ITEM: usize = 12;
/// Longest label, in characters
pub const MAX_LABEL_CHARS: usize = 20;
/// Largest stroke path, in bytes (checked before parsing)
pub const MAX_STROKE_PATH_BYTES: usize = 20 * 1024;

/// Why a stroke, item or label is not valid.
#[derive(Clone, Debug, PartialEq)]
pub enum ValidationError {
    /// The stroke's path data could not be parsed
    Path {
        /// index of the stroke
        stroke: usize,
        /// the parse error
        error: PathError,
    },
    /// The stroke's path data is larger than [`MAX_STROKE_PATH_BYTES`]
    PathTooLong {
        /// index of the stroke
        stroke: usize,
    },
    /// The stroke has fewer than 2 distinct points
    TooShort {
        /// index of the stroke
        stroke: usize,
    },
    /// The stroke leaves the 1000 box
    OutOfBox {
        /// index of the stroke
        stroke: usize,
    },
    /// The item has no strokes
    NoStrokes,
    /// The item has more than [`MAX_STROKES_PER_ITEM`] strokes
    TooManyStrokes,
    /// The label is empty or longer than [`MAX_LABEL_CHARS`]
    Label,
    /// The lane width is outside 60–260
    LaneWidth,
}

impl fmt::Display for ValidationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Path { stroke, error } => write!(f, "stroke {}: {error}", stroke + 1),
            Self::PathTooLong { stroke } => write!(f, "stroke {} is too long", stroke + 1),
            Self::TooShort { stroke } => write!(f, "stroke {} needs at least 2 points", stroke + 1),
            Self::OutOfBox { stroke } => write!(f, "stroke {} leaves the glyph box", stroke + 1),
            Self::NoStrokes => write!(f, "an item needs at least 1 stroke"),
            Self::TooManyStrokes => {
                write!(f, "an item can have at most {MAX_STROKES_PER_ITEM} strokes")
            }
            Self::Label => write!(f, "label must be 1 to {MAX_LABEL_CHARS} characters"),
            Self::LaneWidth => write!(
                f,
                "lane width must be between {MIN_LANE_WIDTH} and {MAX_LANE_WIDTH}"
            ),
        }
    }
}

impl std::error::Error for ValidationError {}

/// A stroke path parses, has at least 2 distinct points, and stays inside the 1000 box.
pub fn validate_stroke_at(index: usize, stroke: &Stroke) -> Result<(), ValidationError> {
    if stroke.path.len() > MAX_STROKE_PATH_BYTES {
        return Err(ValidationError::PathTooLong { stroke: index });
    }
    let parsed = parse_path(&stroke.path).map_err(|error| ValidationError::Path {
        stroke: index,
        error,
    })?;
    let points = parsed.flatten(8.0);
    let first = points[0];
    if !points.iter().any(|p| p.distance(&first) > 0.0) {
        return Err(ValidationError::TooShort { stroke: index });
    }
    if !points.iter().all(in_box) {
        return Err(ValidationError::OutOfBox { stroke: index });
    }
    Ok(())
}

/// Same as [`validate_stroke_at`], for a stroke on its own.
pub fn validate_stroke(stroke: &Stroke) -> Result<(), ValidationError> {
    validate_stroke_at(0, stroke)
}

fn in_box(p: &Point) -> bool {
    (0.0..=GLYPH_BOX).contains(&p.x) && (0.0..=GLYPH_BOX).contains(&p.y)
}

/// A label is not blank and at most [`MAX_LABEL_CHARS`] characters (counted untrimmed, as
/// stored).
pub fn validate_label(label: &str) -> Result<(), ValidationError> {
    if label.trim().is_empty() || label.chars().count() > MAX_LABEL_CHARS {
        Err(ValidationError::Label)
    } else {
        Ok(())
    }
}

/// Lane width is within 60–260.
pub fn validate_lane_width(lane_width: f32) -> Result<(), ValidationError> {
    if (MIN_LANE_WIDTH..=MAX_LANE_WIDTH).contains(&lane_width) {
        Ok(())
    } else {
        Err(ValidationError::LaneWidth)
    }
}

/// Strokes of one item: 1 to [`MAX_STROKES_PER_ITEM`], each valid.
pub fn validate_strokes(strokes: &[Stroke]) -> Result<(), ValidationError> {
    if strokes.is_empty() {
        return Err(ValidationError::NoStrokes);
    }
    if strokes.len() > MAX_STROKES_PER_ITEM {
        return Err(ValidationError::TooManyStrokes);
    }
    for (index, stroke) in strokes.iter().enumerate() {
        validate_stroke_at(index, stroke)?;
    }
    Ok(())
}

/// A whole item: label, lane width and strokes.
pub fn validate_item(item: &TraceItem) -> Result<(), ValidationError> {
    validate_label(&item.label)?;
    validate_lane_width(item.lane_width)?;
    validate_strokes(&item.strokes)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn item(strokes: &[&str]) -> TraceItem {
        TraceItem::new(
            uuid::Uuid::from_u128(1),
            "A",
            strokes.iter().map(|s| Stroke::new(*s)).collect(),
            160.0,
        )
    }

    #[test]
    fn valid_item() {
        assert_eq!(validate_item(&item(&["M500 180 L290 780"])), Ok(()));
    }

    #[test]
    fn invalid_items() {
        assert_eq!(validate_item(&item(&[])), Err(ValidationError::NoStrokes));
        assert_eq!(
            validate_item(&item(&["M500 180 L500 180"])),
            Err(ValidationError::TooShort { stroke: 0 })
        );
        assert_eq!(
            validate_item(&item(&["M500 180 L290 780", "M-5 0 L100 100"])),
            Err(ValidationError::OutOfBox { stroke: 1 })
        );
        // curve bulging outside the box even though its end points are inside
        assert_eq!(
            validate_item(&item(&["M10 500 Q-200 500 10 600"])),
            Err(ValidationError::OutOfBox { stroke: 0 })
        );
        let many: Vec<&str> = std::iter::repeat("M1 1 L2 2").take(13).collect();
        assert_eq!(
            validate_item(&item(&many)),
            Err(ValidationError::TooManyStrokes)
        );
        let mut long = item(&["M1 1 L2 2"]);
        long.label = "x".repeat(21);
        assert_eq!(validate_item(&long), Err(ValidationError::Label));
        let mut padded = item(&["M1 1 L2 2"]);
        padded.label = format!("{}A{}", " ".repeat(10), " ".repeat(10));
        assert_eq!(validate_item(&padded), Err(ValidationError::Label));
        let mut blank = item(&["M1 1 L2 2"]);
        blank.label = "   ".into();
        assert_eq!(validate_item(&blank), Err(ValidationError::Label));
        let huge = format!("M1 1{}", " L2 2".repeat(5000));
        assert_eq!(
            validate_item(&item(&[huge.as_str()])),
            Err(ValidationError::PathTooLong { stroke: 0 })
        );
        let mut lane = item(&["M1 1 L2 2"]);
        lane.lane_width = 300.0;
        assert_eq!(validate_item(&lane), Err(ValidationError::LaneWidth));
        assert!(matches!(
            validate_item(&item(&["M1 1 Z"])),
            Err(ValidationError::Path { stroke: 0, .. })
        ));
    }
}
