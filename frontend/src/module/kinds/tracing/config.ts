// The tunable numbers of tracing. All distances are in glyph units (the 1000 × 1000 box).
//
// Owns: the constants of _common/src/config.rs and board.ts, tolerance, stars, lineWidth. Consumers: common, components, play and
// edit of this kind. Cases: common/scoring.test.ts.
import type { TracingContent } from "../../../contract/index";

export type Strictness = TracingContent["play_settings"]["strictness"];

/** Expected and student strokes are resampled every this many units. */
export const RESAMPLE_STEP = 4;
/** A stroke is complete when this share of its samples is covered. */
export const COVERAGE_COMPLETE = Math.fround(0.9);
/** Share of consecutive steps that must not go backwards for the direction to count as right. */
export const DIRECTION_MONOTONIC = Math.fround(0.7);
/** Student line width as a share of the lane width. */
export const LINE_WIDTH_RATIO = 0.14;
/** Lane border width = lane width + this many units. */
export const LANE_BORDER_EXTRA = 12;
/** An expected stroke shorter than this share of the lane width is a dot, which a tap completes. */
export const DOT_RATIO = 0.5;
/** A student stroke shorter than this share of the lane width is a tap and is ignored, unless it completes a dot. */
export const MIN_STROKE_RATIO = 0.5;
/**
 * When several incomplete strokes start near where the student started, the expected one keeps the student's stroke unless
 * another fits better (by mean distance) by more than this share of the lane width.
 */
export const BEST_FIT_MARGIN_RATIO = 0.125;
/** A point is projected within this share of the lane width of the last projection, so closed shapes keep a direction. */
export const PROJECTION_WINDOW_RATIO = 1;
/** 3 stars at or above this score. */
export const THREE_STARS = 90;
/** 2 stars at or above this score. */
export const TWO_STARS = 70;
/** The "Oops" bubble hides this long after the point is back inside. */
export const OOPS_HIDE_MS = 1000;
/** A rejected stroke fades out over this long; tracing-board.module.css has the same number. */
export const REJECT_FADE_MS = 300;
/** "Well done!" shows this long when the score card is off; longer when the student can try again. */
export const WELL_DONE_MS = 1500;
export const WELL_DONE_AGAIN_MS = 4000;
/** Wand sparkles fade over this long; tracing-board.module.css has the same number. */
export const SPARKLE_MS = 400;
/** The answer of the server when an alphabet of that name exists. */
export const STATUS_CONFLICT = 409;

/** Extra distance past the lane edge that still counts as inside, as a share of the lane width. */
const STRICTNESS_FACTOR: Readonly<Record<Strictness, number>> = { Gentle: 0.5, Medium: 0.25, Strict: 0 };

/** Half the lane plus the strictness' share of it (f32, as the scores are computed). */
export function tolerance(laneWidth: number, strictness: Strictness): number {
  const lane = Math.fround(laneWidth);
  return Math.fround(Math.fround(lane / 2) + Math.fround(STRICTNESS_FACTOR[strictness] * lane));
}

/** Stars for a score: 3 at 90 or more, 2 at 70 or more, 1 below. A try that does not pass has one at most, and none for 0. */
export function stars(score: number, passed: boolean): 0 | 1 | 2 | 3 {
  if (!passed) return score > 0 ? 1 : 0;
  if (score >= THREE_STARS) return 3;
  return score >= TWO_STARS ? 2 : 1;
}

/** The size of the player's board, in rem. */
export const BOARD_SIZE = 760;
/** The size of the trace on the score card, in rem. */
export const SCORE_BOARD_SIZE = 360;
