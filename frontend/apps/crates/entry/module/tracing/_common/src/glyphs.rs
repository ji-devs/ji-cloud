//! Built-in glyph sets, compiled in from the JSON files in `glyphs/`.
//!
//! Metrics (1000 box, y down): baseline y = 780. Latin capitals and numbers from y = 180;
//! lowercase x-height y = 420, ascenders y = 180, descenders to y = 940. Hebrew letters sit
//! between y = 300 and 780; ל rises to 160; ק and the final forms descend to 940. Every
//! centerline stays at least lane_width / 2 + 20 from the box edge.

use serde::Deserialize;
use shared::domain::module::body::tracing::{BuiltInSet, LetterCase, Stroke, TraceItem};
use std::sync::OnceLock;
use uuid::Uuid;

/// One of the six built-in glyph files.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum GlyphSetId {
    /// A–Z
    EnglishUpper,
    /// a–z
    EnglishLower,
    /// א–ת and final forms, print
    HebrewPrint,
    /// א–ת and final forms, cursive
    HebrewCursive,
    /// 0–9
    Numbers,
    /// Basic shapes
    Shapes,
}

impl GlyphSetId {
    /// Every set, in gallery order
    pub const ALL: [GlyphSetId; 6] = [
        Self::EnglishUpper,
        Self::EnglishLower,
        Self::HebrewPrint,
        Self::HebrewCursive,
        Self::Numbers,
        Self::Shapes,
    ];

    /// The set shown for a built-in source
    pub fn for_source(set: BuiltInSet, case: LetterCase) -> Self {
        match (set, case) {
            (BuiltInSet::English, LetterCase::Upper) => Self::EnglishUpper,
            (BuiltInSet::English, LetterCase::Lower) => Self::EnglishLower,
            (BuiltInSet::HebrewPrint, _) => Self::HebrewPrint,
            (BuiltInSet::HebrewCursive, _) => Self::HebrewCursive,
            (BuiltInSet::Numbers, _) => Self::Numbers,
            (BuiltInSet::Shapes, _) => Self::Shapes,
        }
    }

    /// The file's `set` name
    pub fn name(&self) -> &'static str {
        match self {
            Self::EnglishUpper => "english_upper",
            Self::EnglishLower => "english_lower",
            Self::HebrewPrint => "hebrew_print",
            Self::HebrewCursive => "hebrew_cursive",
            Self::Numbers => "numbers",
            Self::Shapes => "shapes",
        }
    }

    /// A heading for the gallery
    pub fn title(&self) -> &'static str {
        match self {
            Self::EnglishUpper => "English (upper case)",
            Self::EnglishLower => "English (lower case)",
            Self::HebrewPrint => "Hebrew (print)",
            Self::HebrewCursive => "Hebrew (cursive)",
            Self::Numbers => "Numbers",
            Self::Shapes => "Shapes",
        }
    }

    fn source(&self) -> &'static str {
        match self {
            Self::EnglishUpper => include_str!("../glyphs/english_upper.json"),
            Self::EnglishLower => include_str!("../glyphs/english_lower.json"),
            Self::HebrewPrint => include_str!("../glyphs/hebrew_print.json"),
            Self::HebrewCursive => include_str!("../glyphs/hebrew_cursive.json"),
            Self::Numbers => include_str!("../glyphs/numbers.json"),
            Self::Shapes => include_str!("../glyphs/shapes.json"),
        }
    }

    /// The parsed set
    pub fn set(&self) -> &'static GlyphSet {
        static SETS: OnceLock<Vec<GlyphSet>> = OnceLock::new();
        let sets = SETS.get_or_init(|| {
            Self::ALL
                .iter()
                .map(|id| {
                    serde_json::from_str(id.source())
                        .unwrap_or_else(|e| panic!("bad glyph file {}: {e}", id.name()))
                })
                .collect()
        });
        let index = Self::ALL.iter().position(|id| id == self).unwrap_or(0);
        &sets[index]
    }
}

/// A glyph file.
#[derive(Clone, Debug, Deserialize)]
pub struct GlyphSet {
    /// The set name
    pub set: String,
    /// "ltr" or "rtl"
    pub direction: String,
    /// The glyphs, in set order
    pub glyphs: Vec<Glyph>,
}

impl GlyphSet {
    /// Whether the set is written right to left
    pub fn is_rtl(&self) -> bool {
        self.direction == "rtl"
    }

    /// Find a glyph by label
    pub fn glyph(&self, label: &str) -> Option<&Glyph> {
        self.glyphs.iter().find(|g| g.label == label)
    }

    /// Position of a glyph in the set
    pub fn index_of(&self, label: &str) -> Option<usize> {
        self.glyphs.iter().position(|g| g.label == label)
    }

    /// Every glyph from `from` to `to`, inclusive, in set order (either way round).
    pub fn range(&self, from: &str, to: &str) -> Vec<&Glyph> {
        match (self.index_of(from), self.index_of(to)) {
            (Some(a), Some(b)) => {
                let (lo, hi) = if a <= b { (a, b) } else { (b, a) };
                self.glyphs[lo..=hi].iter().collect()
            }
            _ => Vec::new(),
        }
    }
}

/// One built-in glyph.
#[derive(Clone, Debug, Deserialize)]
pub struct Glyph {
    /// "A", "א", "7", "Heart"
    pub label: String,
    /// Lane width in glyph units
    pub lane_width: f32,
    /// Stroke path data, in order
    pub strokes: Vec<String>,
}

impl Glyph {
    /// The strokes
    pub fn strokes(&self) -> Vec<Stroke> {
        self.strokes.iter().map(Stroke::new).collect()
    }

    /// A trace item holding its own copy of this glyph
    pub fn to_item(&self, id: Uuid) -> TraceItem {
        TraceItem::new(id, self.label.clone(), self.strokes(), self.lane_width)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        geometry::{resample, ExpectedStroke},
        scoring::{TryState, UpOutcome},
    };
    use shared::domain::module::body::tracing::{
        path::parse_path, validate_item, OutOfOrder, Strictness,
    };

    #[test]
    fn counts() {
        let count = |id: GlyphSetId| id.set().glyphs.len();
        assert_eq!(count(GlyphSetId::EnglishUpper), 26);
        assert_eq!(count(GlyphSetId::EnglishLower), 26);
        assert_eq!(count(GlyphSetId::HebrewPrint), 27);
        assert_eq!(count(GlyphSetId::HebrewCursive), 27);
        assert_eq!(count(GlyphSetId::Numbers), 10);
        assert_eq!(count(GlyphSetId::Shapes), 8);
        for id in GlyphSetId::ALL {
            assert_eq!(id.set().set, id.name());
            assert_eq!(
                id.set().is_rtl(),
                matches!(id, GlyphSetId::HebrewPrint | GlyphSetId::HebrewCursive)
            );
        }
    }

    #[test]
    fn every_glyph_passes_validation() {
        for id in GlyphSetId::ALL {
            let set = id.set();
            let mut labels = std::collections::HashSet::new();
            for glyph in &set.glyphs {
                assert!(labels.insert(&glyph.label), "duplicate {}", glyph.label);
                let item = glyph.to_item(Uuid::nil());
                assert_eq!(validate_item(&item), Ok(()), "{} {}", set.set, glyph.label);
            }
        }
    }

    #[test]
    fn centerlines_keep_their_margin() {
        for id in GlyphSetId::ALL {
            for glyph in &id.set().glyphs {
                let margin = glyph.lane_width / 2.0 + 20.0;
                for stroke in &glyph.strokes {
                    for p in parse_path(stroke).unwrap().flatten(4.0) {
                        let ok = p.x >= margin
                            && p.y >= margin
                            && p.x <= 1000.0 - margin
                            && p.y <= 1000.0 - margin;
                        assert!(ok, "{} {}: {p:?}", id.name(), glyph.label);
                    }
                }
            }
        }
    }

    #[test]
    fn only_expected_glyphs_have_dots() {
        let mut with_dots = Vec::new();
        for id in GlyphSetId::ALL {
            for glyph in &id.set().glyphs {
                let dots = ExpectedStroke::from_strokes(&glyph.strokes())
                    .iter()
                    .filter(|e| e.length() < glyph.lane_width)
                    .count();
                if dots > 0 {
                    with_dots.push(format!("{}:{}", id.name(), glyph.label));
                }
            }
        }
        assert_eq!(
            with_dots,
            vec![
                "english_lower:i",
                "english_lower:j",
                "hebrew_print:י",
                "hebrew_cursive:י"
            ]
        );
    }

    /// Replaying every glyph's own strokes, in order, must score 100.
    #[test]
    fn replaying_every_glyph_scores_100() {
        for id in GlyphSetId::ALL {
            for glyph in &id.set().glyphs {
                let item = glyph.to_item(Uuid::nil());
                let mut state =
                    TryState::new(&item, Strictness::Strict, OutOfOrder::StopAndShowStart);
                let mut last = UpOutcome::Ignored;
                for stroke in &item.strokes {
                    let points = resample(&parse_path(&stroke.path).unwrap().flatten(2.0), 2.0);
                    state.pointer_down(points[0], 0);
                    for p in &points[1..] {
                        state.pointer_move(*p);
                    }
                    last = state.pointer_up();
                }
                match last {
                    UpOutcome::Accepted {
                        finished: Some(score),
                        ..
                    } => assert_eq!(score.score, 100, "{} {}", id.name(), glyph.label),
                    other => panic!("{} {}: {other:?}", id.name(), glyph.label),
                }
            }
        }
    }

    #[test]
    fn range_is_inclusive_either_way() {
        let set = GlyphSetId::EnglishUpper.set();
        let labels = |v: Vec<&Glyph>| v.iter().map(|g| g.label.clone()).collect::<Vec<_>>();
        assert_eq!(labels(set.range("A", "C")), vec!["A", "B", "C"]);
        assert_eq!(labels(set.range("C", "A")), vec!["A", "B", "C"]);
        assert!(set.range("A", "?").is_empty());
    }
}
