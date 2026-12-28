// Polyline geometry in glyph units.
//
// Owns: _common/src/geometry.rs: resampling, projection, expected strokes, and the edits of a stroke's points.
// Numbers are Rust f32: every step is rounded with Math.fround, so scores and saved paths come out the same.
// Consumers: scoring.ts, the player's board, the editor's stroke tool. Cases: geometry.test.ts, scoring.test.ts.
import type { Stroke } from "../../../../contract/index";
import { distance, flatten, parsePath, type ParsedPath, type Point, type Segment } from "../../../../lib/module-body/tracing/path";
import { GLYPH_BOX } from "../../../../lib/module-body/tracing/validation";
import { RESAMPLE_STEP } from "../config";
import { polylineToPath, toPathString } from "./path-writer";

export type { Point };

const f32 = Math.fround;
const ORIGIN: Point = { x: 0, y: 0 };

/** Point::new: any number becomes an f32. */
export function point(x: number, y: number): Point {
  return { x: f32(x), y: f32(y) };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** `windows(2)` with the index of the first point. */
function eachPiece(points: readonly Point[], visit: (a: Point, b: Point, index: number) => void): void {
  let a = points[0];
  for (let i = 1; i < points.length; i++) {
    const b = points[i];
    if (a !== undefined && b !== undefined) visit(a, b, i - 1);
    a = b;
  }
}

/** The point `t` of the way from `a` to `b`. */
function along(a: Point, b: Point, t: number): Point {
  return { x: f32(a.x + f32(f32(b.x - a.x) * t)), y: f32(a.y + f32(f32(b.y - a.y) * t)) };
}

export function polylineLength(points: readonly Point[]): number {
  let total = 0;
  eachPiece(points, (a, b) => {
    total = f32(total + distance(a, b));
  });
  return total;
}

/** Consecutive points come out `step` apart along the line. The first and last points are always kept. */
export function resample(points: readonly Point[], step: number): Point[] {
  const first = points[0];
  if (first === undefined) return [];
  const out = [first];
  /** The distance since the last point that was put out. */
  let carried = 0;
  eachPiece(points, (a, b) => {
    const length = distance(a, b);
    if (length <= 0) return;
    let at = f32(step - carried);
    while (at <= length) {
      out.push(along(a, b, f32(at / length)));
      at = f32(at + step);
    }
    carried = f32(length - f32(at - step));
  });
  const [last, end] = [out.at(-1), points.at(-1)];
  if (last !== undefined && end !== undefined && distance(last, end) > f32(1e-3)) out.push(end);
  return out;
}

/** The share of the way from `a` to `b` where the line is nearest to `p`, with the squared length of the piece. */
function nearestShare(p: Point, a: Point, b: Point): { readonly t: number; readonly squared: number } {
  const [dx, dy] = [f32(b.x - a.x), f32(b.y - a.y)];
  const squared = f32(f32(dx * dx) + f32(dy * dy));
  if (squared <= 0) return { t: 0, squared };
  const dot = f32(f32(f32(p.x - a.x) * dx) + f32(f32(p.y - a.y) * dy));
  return { t: clamp(f32(dot / squared), 0, 1), squared };
}

/** A polyline with the arc length at each point. */
export interface Polyline {
  readonly points: readonly Point[];
  readonly cumulative: readonly number[];
}

/** A point's distance to a line, and the arc length where the line is nearest. */
export interface Projection {
  readonly distance: number;
  readonly at: number;
}

export function polyline(points: readonly Point[]): Polyline {
  const cumulative = points.length === 0 ? [] : [0];
  let total = 0;
  eachPiece(points, (a, b) => {
    total = f32(total + distance(a, b));
    cumulative.push(total);
  });
  return { points, cumulative };
}

export function lineLength(line: Polyline): number {
  return line.cumulative.at(-1) ?? 0;
}

export function lineStart(line: Polyline): Point {
  return line.points[0] ?? ORIGIN;
}

export function lineEnd(line: Polyline): Point {
  return line.points.at(-1) ?? ORIGIN;
}

function projectWhere(line: Polyline, p: Point, none: number, includes: (from: number, to: number) => boolean): Projection {
  const { points, cumulative } = line;
  if (points.length === 1) return { distance: distance(p, lineStart(line)), at: 0 };
  let best: Projection = { distance: Number.POSITIVE_INFINITY, at: none };
  eachPiece(points, (a, b, i) => {
    const from = cumulative[i] ?? 0;
    if (!includes(from, cumulative[i + 1] ?? 0)) return;
    const { t, squared } = nearestShare(p, a, b);
    const found = distance(p, along(a, b, t));
    if (found < best.distance) best = { distance: found, at: f32(from + f32(t * f32(Math.sqrt(squared)))) };
  });
  return best;
}

export function project(line: Polyline, p: Point): Projection {
  return projectWhere(line, p, 0, () => true);
}

/** Only over the part of the line whose arc length is within `window` of `near`. */
export function projectWithin(line: Polyline, p: Point, near: number, window: number): Projection {
  const [low, high] = [f32(near - window), f32(near + window)];
  return projectWhere(line, p, near, (from, to) => !(to < low || from > high));
}

export function distanceToLine(line: Polyline, p: Point): number {
  return project(line, p).distance;
}

/** An expected stroke: its center line, flattened and resampled every RESAMPLE_STEP units. */
export type ExpectedStroke = Polyline;

/** ExpectedStroke::from_strokes: strokes that do not parse are left out. */
export function expectedStrokes(strokes: readonly Stroke[]): ExpectedStroke[] {
  return strokes.flatMap(({ path }) => {
    const parsed = parsePath(path);
    return parsed.ok ? [polyline(resample(flatten(parsed.value, RESAMPLE_STEP), RESAMPLE_STEP))] : [];
  });
}

/** Ramer–Douglas–Peucker simplification. */
export function simplify(points: readonly Point[], maxDistance: number): Point[] {
  if (points.length < 3) return [...points];
  const keep = new Set([0, points.length - 1]);
  const stack: [number, number][] = [[0, points.length - 1]];
  for (let range = stack.pop(); range !== undefined; range = stack.pop()) {
    const [start, end] = range;
    const [a, b] = [points[start], points[end]];
    if (a === undefined || b === undefined) continue;
    let [farthest, index] = [0, start];
    for (let i = start + 1; i < end; i++) {
      const p = points[i];
      if (p === undefined) continue;
      const found = distance(p, along(a, b, nearestShare(p, a, b).t));
      if (found > farthest) [farthest, index] = [found, i];
    }
    if (farthest > maxDistance) {
      keep.add(index);
      stack.push([start, index], [index, end]);
    }
  }
  return points.filter((_, i) => keep.has(i));
}

/** One pass of Chaikin corner cutting. The end points stay. */
export function smooth(points: readonly Point[]): Point[] {
  const [first, last] = [points[0], points.at(-1)];
  if (points.length < 3 || first === undefined || last === undefined) return [...points];
  const mix = (a: number, share: number, b: number): number => f32(f32(share * a) + f32((1 - share) * b));
  const out = [first];
  eachPiece(points, (a, b) => {
    for (const share of [0.75, 0.25]) out.push({ x: mix(a.x, share, b.x), y: mix(a.y, share, b.y) });
  });
  out.push(last);
  return out;
}

export function clampToBox(p: Point): Point {
  return { x: clamp(p.x, 0, GLYPH_BOX), y: clamp(p.y, 0, GLYPH_BOX) };
}

/** A hand-drawn line as stroke path data: simplified, smoothed. Null when fewer than 2 distinct points remain. */
export function drawnPointsToStroke(points: readonly Point[]): Stroke | null {
  const simplified = simplify(points.map(clampToBox), 3);
  if (simplified.length < 2 || polylineLength(simplified) <= 0) return null;
  return { path: polylineToPath(smooth(simplified)) };
}

function segmentEnd({ points }: Segment): Point {
  return points[points.length - 1] ?? ORIGIN;
}

/** The start of a stroke path and the end of each of its commands, which the stroke tool shows as handles. */
export function strokePoints({ path }: Stroke): Point[] {
  const parsed = parsePath(path);
  return parsed.ok ? [parsed.value.start, ...parsed.value.segments.map(segmentEnd)] : [];
}

/** Moves one point of a stroke (0 is the start). The control points beside it move with it, so curves keep their shape. */
export function moveStrokePoint(stroke: Stroke, index: number, target: Point): Stroke | null {
  const parsed = parsePath(stroke.path);
  if (!parsed.ok) return null;
  const to = clampToBox(target);
  const segments = [...parsed.value.segments];
  const moved = segments[index - 1];
  if (index !== 0 && moved === undefined) return null;
  const from = moved === undefined ? parsed.value.start : segmentEnd(moved);
  const [dx, dy] = [f32(to.x - from.x), f32(to.y - from.y)];
  const shift = (p: Point): Point => clampToBox({ x: f32(p.x + dx), y: f32(p.y + dy) });
  if (moved !== undefined) segments[index - 1] = withEnd(moved, to, shift);
  const next = segments[index];
  if (next?.kind === "Cubic") {
    const [control1, control2, end] = next.points;
    segments[index] = { kind: "Cubic", points: [shift(control1), control2, end] };
  }
  return { path: toPathString({ start: moved === undefined ? to : parsed.value.start, segments }) };
}

function withEnd(segment: Segment, to: Point, shift: (p: Point) => Point): Segment {
  switch (segment.kind) {
    case "Line":
      return { kind: "Line", points: [to] };
    case "Quad":
      return { kind: "Quad", points: [segment.points[0], to] };
    case "Cubic":
      return { kind: "Cubic", points: [segment.points[0], shift(segment.points[1]), to] };
  }
}

/** Null when fewer than 2 points would remain. A point in the middle leaves a straight line between its neighbors. */
export function deleteStrokePoint(stroke: Stroke, index: number): Stroke | null {
  const parsed = parsePath(stroke.path);
  if (!parsed.ok) return null;
  const { start, segments } = parsed.value;
  if (segments.length < 2 || index > segments.length) return null;
  return { path: toPathString(withoutPoint({ start, segments }, index)) };
}

function withoutPoint({ start, segments }: ParsedPath, index: number): ParsedPath {
  const [first, next] = [segments[0], segments[index]];
  if (index === 0) return { start: first === undefined ? start : segmentEnd(first), segments: segments.slice(1) };
  if (next === undefined) return { start, segments: segments.slice(0, -1) };
  return { start, segments: [...segments.slice(0, index - 1), { kind: "Line", points: [segmentEnd(next)] }, ...segments.slice(index + 1)] };
}
