// The scoring of one try at one item.
//
// Owns: TryState of _common/src/scoring.rs: which stroke a drawn line belongs to, the order and direction checks, the
// score, and the "ink" (what the student drew, with colors and off-track flags), so that the board and the score card draw
// straight from it. Positions are glyph units; numbers are f32 (Math.fround), so every score comes out the same.
// Consumers: play/base/game. Cases: scoring.test.ts, common.test.ts, built-in-glyphs.test.ts.
import type { TraceItem, TracingContent } from "../../../../contract/index";
import {
  BEST_FIT_MARGIN_RATIO,
  COVERAGE_COMPLETE,
  DIRECTION_MONOTONIC,
  DOT_RATIO,
  MIN_STROKE_RATIO,
  PROJECTION_WINDOW_RATIO,
  RESAMPLE_STEP,
  tolerance,
  type Strictness,
} from "../config";
import {
  distanceToLine,
  expectedStrokes,
  lineEnd,
  lineLength,
  lineStart,
  polylineLength,
  project,
  projectWithin,
  resample,
  type ExpectedStroke,
  type Point,
  type Projection,
} from "./geometry";
import { distance } from "../../../../lib/module-body/tracing/path";
import { roundF32 } from "./path-writer";

const f32 = Math.fround;

export type OutOfOrder = TracingContent["play_settings"]["out_of_order"];

/** A drawn point, and whether it was further than the tolerance from every center line. */
export interface InkPoint {
  readonly p: Point;
  readonly off: boolean;
}

/** A run of line drawn in one color; `color` is an id of common/palette.ts. */
export interface InkSegment {
  readonly color: number;
  readonly points: InkPoint[];
}

export interface TryConfig {
  readonly laneWidth: number;
  readonly strictness: Strictness;
  readonly outOfOrder: OutOfOrder;
}

/** Progress on one expected stroke. */
export interface StrokeProgress {
  /** Share of its samples that are covered, 0 to 1. */
  coverage: number;
  /** 90% covered, or tapped for a dot. */
  complete: boolean;
  /** Right order and direction, never rejected. */
  rightFirstTime: boolean;
  /** Shorter than half the lane width. */
  readonly isDot: boolean;
}

/** A line of the student that was kept. */
interface StudentStroke {
  readonly assigned: number;
  readonly raw: Point[];
  readonly ink: InkSegment[];
}

/** The line being drawn. */
interface ActiveStroke {
  readonly raw: Point[];
  readonly ink: InkSegment[];
  /** It goes on with a kept line on this expected stroke. */
  readonly continuationOf: number | null;
  /** This press completed this dot. */
  readonly dot: number | null;
}

/** The score of a finished try. */
export interface TryScore {
  /** Stayed inside the lines, 0 to 100. */
  readonly inside: number;
  /** Strokes in the right order, 0 to 100. */
  readonly order: number;
  /** round(inside × order / 100) */
  readonly score: number;
}

/** What a press did. `stroke` is the expected stroke; `startAt` the one the student should start with instead. */
export type DownOutcome =
  | { readonly kind: "Started" | "Ignored" }
  | { readonly kind: "Continued" | "DotCompleted"; readonly stroke: number }
  | { readonly kind: "DotRejected"; readonly startAt: number };

/** What letting go did. */
export type UpOutcome =
  | { readonly kind: "Ignored" }
  | {
      readonly kind: "Accepted";
      readonly stroke: number;
      readonly complete: boolean;
      /** Out of order or the wrong way round, and kept under "Let them go on". */
      readonly marked: boolean;
      /** The score, when every stroke is complete. */
      readonly finished: TryScore | null;
    }
  | { readonly kind: "Rejected"; readonly startAt: number; /** What was removed, to fade out. */ readonly ink: readonly InkSegment[] };

/** One try at one item. The functions below change it in place. */
export interface TryState {
  readonly config: TryConfig;
  readonly expected: readonly ExpectedStroke[];
  progress: StrokeProgress[];
  kept: StudentStroke[];
  active: ActiveStroke | null;
  finished: TryScore | null;
}

export function createTry(item: Pick<TraceItem, "strokes" | "lane_width">, strictness: Strictness, outOfOrder: OutOfOrder): TryState {
  const state: TryState = {
    config: { laneWidth: f32(item.lane_width), strictness, outOfOrder },
    expected: expectedStrokes(item.strokes),
    progress: [],
    kept: [],
    active: null,
    finished: null,
  };
  resetTry(state);
  return state;
}

/** Clears the drawing and starts the try over. */
export function resetTry(state: TryState): void {
  state.progress = state.expected.map((line) => ({ coverage: 0, complete: false, rightFirstTime: true, isDot: lineLength(line) < f32(state.config.laneWidth * DOT_RATIO) }));
  state.kept = [];
  state.active = null;
  state.finished = null;
}

export function halfLane(state: TryState): number {
  return f32(state.config.laneWidth / 2);
}

export function tryTolerance(state: TryState): number {
  return tolerance(state.config.laneWidth, state.config.strictness);
}

/** The first stroke that is not complete, or null. */
export function currentStroke(state: TryState): number | null {
  const index = state.progress.findIndex((progress) => !progress.complete);
  return index === -1 ? null : index;
}

/** Every ink segment: the kept lines first, then the one being drawn. */
export function inkOf(state: TryState): InkSegment[] {
  return [...state.kept.flatMap((stroke) => stroke.ink), ...(state.active?.ink ?? [])];
}

/** Further than the tolerance from every center line. */
export function isOffTrack(state: TryState, p: Point): boolean {
  const limit = tryTolerance(state);
  return state.expected.every((line) => distanceToLine(line, p) > limit);
}

function progressOf(state: TryState, stroke: number): StrokeProgress {
  const progress = state.progress[stroke];
  if (progress === undefined) throw new Error(`no stroke ${stroke}`);
  return progress;
}

function lineOf(state: TryState, stroke: number): ExpectedStroke {
  const line = state.expected[stroke];
  if (line === undefined) throw new Error(`no stroke ${stroke}`);
  return line;
}

/**
 * The dot a press at `p` is for. The current stroke's start wins over a dot out of order: another dot only takes the press
 * when that is not near where the current stroke starts.
 */
function dotAt(state: TryState, p: Point, current: number): number | null {
  const isNearDot = (stroke: number): boolean => progressOf(state, stroke).isDot && distanceToLine(lineOf(state, stroke), p) <= halfLane(state);
  if (isNearDot(current)) return current;
  const isNearStart = distance(lineStart(lineOf(state, current)), p) <= state.config.laneWidth;
  if (!progressOf(state, current).isDot && isNearStart) return null;
  const dot = state.progress.findIndex((progress, stroke) => !progress.complete && isNearDot(stroke));
  return dot === -1 ? null : dot;
}

/** The pointer goes down at `p`, drawing in `color`. */
export function pointerDown(state: TryState, p: Point, color: number): DownOutcome {
  const current = currentStroke(state);
  if (state.finished !== null || current === null) return { kind: "Ignored" };
  const ink: InkSegment = { color, points: [{ p, off: isOffTrack(state, p) }] };

  const dot = dotAt(state, p, current);
  if (dot !== null) {
    if (dot !== current) {
      progressOf(state, current).rightFirstTime = false;
      if (state.config.outOfOrder === "StopAndShowStart") return { kind: "DotRejected", startAt: current };
      progressOf(state, dot).rightFirstTime = false;
    }
    progressOf(state, dot).complete = true;
    state.active = { raw: [p], ink: [ink], continuationOf: null, dot };
    return { kind: "DotCompleted", stroke: dot };
  }

  // An incomplete stroke goes on from where it stopped.
  const last = state.kept.at(-1);
  const stopped = last?.raw.at(-1);
  if (last !== undefined && stopped !== undefined) {
    const { complete, isDot } = progressOf(state, last.assigned);
    if (!complete && !isDot && distance(stopped, p) <= state.config.laneWidth) {
      state.kept.pop();
      state.active = { raw: [...last.raw, p], ink: [...last.ink, ink], continuationOf: last.assigned, dot: null };
      recomputeCoverage(state, last.assigned);
      return { kind: "Continued", stroke: last.assigned };
    }
  }

  state.active = { raw: [p], ink: [ink], continuationOf: null, dot: null };
  return { kind: "Started" };
}

/** The pointer moves to `p` while down. Whether that is off track. */
export function pointerMove(state: TryState, p: Point): boolean {
  const off = isOffTrack(state, p);
  state.active?.raw.push(p);
  state.active?.ink.at(-1)?.points.push({ p, off });
  return off;
}

/** The line being drawn goes on in the new color. */
export function setInkColor(state: TryState, color: number): void {
  const last = state.active?.ink.at(-1);
  if (last?.color === color) return;
  const joint = last?.points.at(-1);
  state.active?.ink.push({ color, points: joint === undefined ? [] : [joint] });
}

/** The pointer goes up: the line is judged. */
export function pointerUp(state: TryState): UpOutcome {
  const { active } = state;
  state.active = null;
  if (active === null) return { kind: "Ignored" };
  if (active.dot !== null) {
    state.kept.push({ assigned: active.dot, raw: active.raw, ink: active.ink });
    return accepted(state, active.dot, !progressOf(state, active.dot).rightFirstTime);
  }
  const current = currentStroke(state);
  if (current === null) return { kind: "Ignored" };

  const { raw, ink, continuationOf } = active;
  const samples = resample(raw, RESAMPLE_STEP);
  if (continuationOf === null && polylineLength(raw) < f32(state.config.laneWidth * MIN_STROKE_RATIO)) return { kind: "Ignored" };
  const assignment = continuationOf === null ? assign(state, samples, current) : { stroke: continuationOf, isOutOfOrder: false, isWrongStart: false };
  const { stroke, isWrongStart } = assignment;
  const isRightDirection = progressOf(state, stroke).isDot || isDirectionRight(state, stroke, samples);
  const isOutOfOrder = assignment.isOutOfOrder || (continuationOf !== null && !isRightDirection);
  const marked = isOutOfOrder || isWrongStart || !isRightDirection;

  if (marked && state.config.outOfOrder === "StopAndShowStart") {
    progressOf(state, current).rightFirstTime = false;
    if (continuationOf !== null) {
      progressOf(state, continuationOf).rightFirstTime = false;
      recomputeCoverage(state, continuationOf);
    }
    return { kind: "Rejected", startAt: current, ink };
  }
  if (marked) {
    // The stroke that was skipped was not drawn in its place either.
    if (isOutOfOrder && !isWrongStart) progressOf(state, current).rightFirstTime = false;
    progressOf(state, stroke).rightFirstTime = false;
  }
  state.kept.push({ assigned: stroke, raw, ink });
  recomputeCoverage(state, stroke);
  return accepted(state, stroke, marked);
}

function accepted(state: TryState, stroke: number, marked: boolean): UpOutcome {
  if (state.finished === null && state.progress.every((progress) => progress.complete)) state.finished = scoreOf(state);
  return { kind: "Accepted", stroke, complete: progressOf(state, stroke).complete, marked, finished: state.finished };
}

interface Assignment {
  readonly stroke: number;
  readonly isOutOfOrder: boolean;
  readonly isWrongStart: boolean;
}

/** The start check: which stroke a line that starts here is. */
function assign(state: TryState, samples: readonly Point[], current: number): Assignment {
  const lane = state.config.laneWidth;
  const start = samples[0];
  const fit = (line: ExpectedStroke): number => f32(samples.reduce((sum, p) => f32(sum + distanceToLine(line, p)), 0) / samples.length);
  const candidates = state.expected.flatMap((line, stroke) => {
    const { complete, isDot } = progressOf(state, stroke);
    if (complete || isDot || start === undefined || distance(lineStart(line), start) > lane) return [];
    return [{ stroke, fit: fit(line) }];
  });
  const first = candidates[0];
  if (first === undefined) return { stroke: current, isOutOfOrder: false, isWrongStart: true };
  const best = candidates.reduce((a, b) => (b.fit < a.fit ? b : a), first);
  const expected = candidates.find((candidate) => candidate.stroke === current);
  const isExpected = expected !== undefined && expected.fit <= f32(best.fit + f32(lane * BEST_FIT_MARGIN_RATIO));
  const stroke = isExpected ? current : best.stroke;
  return { stroke, isOutOfOrder: stroke !== current, isWrongStart: false };
}

/** The arc length of each sample on the line, followed from sample to sample. */
function arcLengths(state: TryState, line: ExpectedStroke, samples: readonly Point[], isClosed: boolean): number[] {
  const length = lineLength(line);
  const window = f32(state.config.laneWidth * PROJECTION_WINDOW_RATIO);
  const slack = f32(halfLane(state) / 2);
  const out: number[] = [];
  for (const p of samples) {
    const anywhere = project(line, p);
    const previous = out.at(-1);
    if (previous === undefined) {
      out.push(anywhere.at);
      continue;
    }
    const nears = isClosed ? [previous, f32(previous - length), f32(previous + length)] : [previous];
    const local = nears.map((near) => projectWithin(line, p, near, window)).reduce((a: Projection, b) => (b.distance < a.distance ? b : a));
    out.push(local.distance <= f32(anywhere.distance + slack) ? local.at : anywhere.at);
  }
  return out;
}

/** The direction check: the line goes forward in all, and at least 70% of its steps do not go back. */
function isDirectionRight(state: TryState, stroke: number, samples: readonly Point[]): boolean {
  const line = lineOf(state, stroke);
  const length = lineLength(line);
  // A closed stroke (circle, square) can be started just behind its seam, so its arc length wraps.
  const isClosed = distance(lineStart(line), lineEnd(line)) <= halfLane(state);
  const at = arcLengths(state, line, samples, isClosed);
  if (at.length < 2) return false;
  const half = f32(length / 2);
  const deltas = at.slice(1).map((to, i) => {
    const delta = f32(to - (at[i] ?? 0));
    if (isClosed && delta < -half) return f32(delta + length);
    return isClosed && delta > half ? f32(delta - length) : delta;
  });
  const net = deltas.reduce((sum, delta) => f32(sum + delta), 0);
  const forward = deltas.filter((delta) => delta >= f32(-0.01)).length;
  return net > 0 && forward >= f32(DIRECTION_MONOTONIC * deltas.length);
}

function recomputeCoverage(state: TryState, stroke: number): void {
  const progress = progressOf(state, stroke);
  if (progress.isDot) return;
  const limit = halfLane(state);
  const samples = state.kept.filter(({ assigned }) => assigned === stroke).flatMap(({ raw }) => resample(raw, RESAMPLE_STEP));
  const { points } = lineOf(state, stroke);
  const covered = points.filter((expected) => samples.some((p) => distance(p, expected) <= limit)).length;
  progress.coverage = points.length === 0 ? 0 : f32(covered / points.length);
  if (progress.coverage >= COVERAGE_COMPLETE) progress.complete = true;
}

/** `count` of `all` as a percentage that is not rounded yet. */
function percent(count: number, all: number): number {
  return all === 0 ? 0 : f32(f32(count * 100) / all);
}

function scoreOf(state: TryState): TryScore {
  const limit = tryTolerance(state);
  const samples = state.kept.flatMap(({ raw }) => resample(raw, RESAMPLE_STEP));
  const isInside = (p: Point): boolean => state.expected.some((line) => distanceToLine(line, p) <= limit);
  const inside = percent(samples.filter(isInside).length, samples.length);
  const order = percent(state.progress.filter((progress) => progress.rightFirstTime).length, state.progress.length);
  return { inside: roundF32(inside), order: roundF32(order), score: roundF32(f32(f32(inside * order) / 100)) };
}
