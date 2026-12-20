//! Tunable numbers for tracing, in one place so they are easy to change.
//!
//! All distances are in glyph units (the 1000×1000 box).

use shared::domain::module::body::tracing::Strictness;

/// Expected and student strokes are resampled every this many units.
pub const RESAMPLE_STEP: f32 = 4.0;

/// A stroke is complete when this share of its samples is covered.
pub const COVERAGE_COMPLETE: f32 = 0.9;

/// Share of consecutive steps that must not go backwards for the direction to count as right.
pub const DIRECTION_MONOTONIC: f32 = 0.7;

// LINE_WIDTH_RATIO, LANE_BORDER_EXTRA and SPARKLE_MS are repeated in
// frontend/elements/src/module/tracing/board.ts: change both together.

/// Student line width as a share of the lane width.
pub const LINE_WIDTH_RATIO: f32 = 0.14;

/// Lane border width = lane width + this many units.
pub const LANE_BORDER_EXTRA: f32 = 12.0;

/// A student stroke shorter than this share of the lane width is a tap, and is ignored
/// (unless it completes a dot).
pub const MIN_STROKE_RATIO: f32 = 0.5;

/// When several incomplete strokes start near where the student started, the expected-next
/// stroke keeps the student stroke unless another one fits better (by mean distance) by more
/// than this share of the lane width (h / 4).
pub const BEST_FIT_MARGIN_RATIO: f32 = 0.125;

/// While following a stroke, a point is projected near the previous projection (within this
/// share of the lane width along the stroke), so closed shapes like circles keep direction.
pub const PROJECTION_WINDOW_RATIO: f32 = 1.0;

/// 3 stars at or above this score
pub const THREE_STARS: u8 = 90;
/// 2 stars at or above this score
pub const TWO_STARS: u8 = 70;

/// The "Oops" bubble hides this long after the point is back inside.
pub const OOPS_HIDE_MS: u32 = 1000;
/// A rejected stroke fades out over this long (instant under reduced motion).
pub const REJECT_FADE_MS: u32 = 300;
/// "Well done!" shows this long when the score card is off.
pub const WELL_DONE_MS: u32 = 1500;
/// Wand sparkles fade over this long.
pub const SPARKLE_MS: u32 = 400;

/// Extra distance past the lane edge that still counts as inside, as a share of the lane width.
pub fn strictness_factor(strictness: Strictness) -> f32 {
    match strictness {
        Strictness::Gentle => 0.5,
        Strictness::Medium => 0.25,
        Strictness::Strict => 0.0,
    }
}

/// Tolerance `t` = h + k × lane width.
pub fn tolerance(lane_width: f32, strictness: Strictness) -> f32 {
    lane_width / 2.0 + strictness_factor(strictness) * lane_width
}

/// Stars for a score: 3 at 90 or more, 2 at 70 or more, 1 below.
pub fn stars(score: u8) -> u8 {
    if score >= THREE_STARS {
        3
    } else if score >= TWO_STARS {
        2
    } else {
        1
    }
}

/// Student line width for a lane width.
pub fn line_width(lane_width: f32) -> f32 {
    lane_width * LINE_WIDTH_RATIO
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stars_thresholds() {
        assert_eq!(stars(100), 3);
        assert_eq!(stars(90), 3);
        assert_eq!(stars(89), 2);
        assert_eq!(stars(70), 2);
        assert_eq!(stars(69), 1);
        assert_eq!(stars(0), 1);
    }

    #[test]
    fn tolerances() {
        assert_eq!(tolerance(160.0, Strictness::Gentle), 160.0);
        assert_eq!(tolerance(160.0, Strictness::Medium), 120.0);
        assert_eq!(tolerance(160.0, Strictness::Strict), 80.0);
    }
}
