//! Data shapes sent to the `<tracing-board>` element.

use serde::Serialize;
use shared::domain::module::body::tracing::{BuiltInSet, ItemSource};

use crate::scoring::InkSegment;

/// A run of ink as the board reads it: color id and flat `x, y, off` triples.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct BoardInk {
    /// color id
    pub color: u8,
    /// x, y, off (0 or 1), x, y, off, …
    pub points: Vec<f32>,
}

impl From<&InkSegment> for BoardInk {
    fn from(segment: &InkSegment) -> Self {
        let mut points = Vec::with_capacity(segment.points.len() * 3);
        for p in &segment.points {
            points.push((p.p.x * 10.0).round() / 10.0);
            points.push((p.p.y * 10.0).round() / 10.0);
            points.push(if p.off { 1.0 } else { 0.0 });
        }
        Self {
            color: segment.color,
            points,
        }
    }
}

/// Convert ink segments for the board.
pub fn board_ink<'a>(segments: impl IntoIterator<Item = &'a InkSegment>) -> Vec<BoardInk> {
    segments.into_iter().map(BoardInk::from).collect()
}

/// What the items of an activity are called.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ItemNoun {
    /// letters
    Letter,
    /// numbers
    Number,
    /// shapes (built-in and uploaded)
    Shape,
}

impl ItemNoun {
    /// The noun for a source
    pub fn for_source(source: &ItemSource) -> Self {
        match source {
            ItemSource::BuiltIn {
                set: BuiltInSet::Numbers,
                ..
            } => Self::Number,
            ItemSource::BuiltIn {
                set: BuiltInSet::Shapes,
                ..
            }
            | ItemSource::Upload => Self::Shape,
            _ => Self::Letter,
        }
    }
}
