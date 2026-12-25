// The path data of a tracing stroke: parsing it and flattening it into points.
//
// Copies shared/rust/src/domain/module/body/tracing/path.rs: Point, Segment, ParsedPath, parse_path, flatten. Writing path
// data (to_path_string, fmt_num, polyline_to_path) comes with the Tracing editor. Used by: validation.ts.
// Numbers are Rust f32: every step is rounded with Math.fround, so the same numbers give the same points, bit for bit.
// Reading a number differs in one case: text is rounded to f64 and then to f32, and Rust rounds once, so text within
// f64 precision of the middle between two f32 can come out one f32 apart (1000.00003051757812500001 is 1000 here). The
// editor writes one decimal.
// External contract: the server parses the same paths when it stores a body or an alphabet.
// Checked by: tracing.test.ts against contract/generated/fixtures/tracing-path.json.
import type { Result } from "../../../contract/index";

const f32 = Math.fround;

/** A point in glyph units (f32). */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Point::distance */
export function distance(a: Point, b: Point): number {
  const [dx, dy] = [f32(a.x - b.x), f32(a.y - b.y)];
  return f32(Math.sqrt(f32(f32(dx * dx) + f32(dy * dy))));
}

/** Point::lerp */
function lerp(a: Point, b: Point, t: number): Point {
  const between = (from: number, to: number): number => f32(from + f32(f32(to - from) * t));
  return { x: between(a.x, b.x), y: between(a.y, b.y) };
}

/** One drawing command of a parsed path. It starts at the end of the one before it. */
export type Segment =
  | { readonly kind: "Line"; readonly points: readonly [end: Point] }
  | { readonly kind: "Quad"; readonly points: readonly [control: Point, end: Point] }
  | { readonly kind: "Cubic"; readonly points: readonly [control1: Point, control2: Point, end: Point] };

/** A parsed stroke path: a start point and the segments that follow it. */
export interface ParsedPath {
  readonly start: Point;
  readonly segments: readonly Segment[];
}

/** Why a path could not be parsed. `command` is the character found instead of M, L, C, Q or a number. */
export type PathError =
  | { readonly kind: "Empty" | "MissingMove" | "MultipleSubpaths" | "BadNumber" | "MissingNumbers" }
  | { readonly kind: "UnsupportedCommand"; readonly command: string };

const failed = (error: PathError): { ok: false; error: PathError } => ({ ok: false, error });

// char::is_whitespace is White_Space, which has U+0085 and not U+FEFF, the opposite of \s.
const SEPARATORS = /[\p{White_Space},]+/uy;
/** The longest run the Rust reads as one number; it can still not be one ("-", "1e"). */
const NUMBER = /(?:[-+\d]\d*(?:\.\d*)?|\.\d*)(?:[eE][-+]?\d*)?/y;

/** tokenize: a command letter or a number each. */
function tokenize(path: string): Result<(string | number)[], PathError> {
  const tokens: (string | number)[] = [];
  let at = 0;
  const match = (pattern: RegExp): string | undefined => {
    pattern.lastIndex = at;
    const found = pattern.exec(path)?.[0];
    at += found?.length ?? 0;
    return found;
  };
  while (at < path.length) {
    if (match(SEPARATORS) !== undefined) continue;
    const command = String.fromCodePoint(path.codePointAt(at) as number);
    if (/^[a-df-zA-DF-Z]$/.test(command)) {
      tokens.push(command);
      at += 1;
      continue;
    }
    const text = match(NUMBER);
    if (text === undefined) return failed({ kind: "UnsupportedCommand", command });
    const value = f32(Number(text));
    if (!Number.isFinite(value)) return failed({ kind: "BadNumber" });
    tokens.push(value);
  }
  return { ok: true, value: tokens };
}

/** parse_path: stroke path data, a single subpath of absolute M, L, C and Q. */
export function parsePath(path: string): Result<ParsedPath, PathError> {
  const tokenized = tokenize(path);
  if (!tokenized.ok) return tokenized;
  const tokens = tokenized.value;
  if (tokens.length === 0) return failed({ kind: "Empty" });

  let at = 0;
  /** The next `count` points, or undefined when the numbers run out. */
  const points = (count: number): Point[] | undefined => {
    const numbers = tokens.slice(at, at + 2 * count);
    at += 2 * count;
    if (numbers.length < 2 * count || !numbers.every((token) => typeof token === "number")) return undefined;
    return Array.from({ length: count }, (_, i) => ({ x: numbers[2 * i] as number, y: numbers[2 * i + 1] as number }));
  };

  const first = tokens[at++];
  if (first !== "M") {
    const isOtherCommand = typeof first === "string" && !"LCQ".includes(first);
    return failed(isOtherCommand ? { kind: "UnsupportedCommand", command: first } : { kind: "MissingMove" });
  }
  const start = points(1)?.[0];
  if (start === undefined) return failed({ kind: "MissingNumbers" });

  const segments: Segment[] = [];
  // Numbers right after M are implicit L commands (SVG rule).
  let current: "L" | "C" | "Q" = "L";
  while (at < tokens.length) {
    const token = tokens[at];
    if (typeof token === "string") {
      if (token === "M") return failed({ kind: "MultipleSubpaths" });
      if (token !== "L" && token !== "C" && token !== "Q") return failed({ kind: "UnsupportedCommand", command: token });
      current = token;
      at += 1;
      // A command must be followed by at least one set of numbers.
      if (typeof tokens[at] !== "number") return failed({ kind: "MissingNumbers" });
      continue;
    }
    const found = points(current === "L" ? 1 : current === "Q" ? 2 : 3);
    if (found === undefined) return failed({ kind: "MissingNumbers" });
    const [a, b, c] = found as [Point, Point, Point];
    if (current === "L") segments.push({ kind: "Line", points: [a] });
    else if (current === "Q") segments.push({ kind: "Quad", points: [a, b] });
    else segments.push({ kind: "Cubic", points: [a, b, c] });
  }
  return { ok: true, value: { start, segments } };
}

/**
 * ParsedPath::flatten: the path as a polyline. A curve is split so that no piece is longer than `maxStep` units,
 * measured on its control polygon, into at most 1000 pieces.
 */
export function flatten(path: ParsedPath, maxStep: number): Point[] {
  const step = Math.max(f32(maxStep), 0.5);
  const out: Point[] = [path.start];
  let from = path.start;
  for (const { kind, points } of path.segments) {
    const end = points[points.length - 1] as Point;
    if (kind === "Line") {
      out.push(end);
    } else {
      const corners = [from, ...points];
      let length = 0;
      for (let i = 1; i < corners.length; i++) length = f32(length + distance(corners[i - 1] as Point, corners[i] as Point));
      const pieces = Math.min(Math.max(Math.ceil(f32(length / step)), 1), 1000);
      for (let i = 1; i <= pieces; i++) {
        const t = f32(i / pieces);
        // De Casteljau: the corners between corners, until one point is left.
        let between = corners;
        while (between.length > 1) between = between.slice(1).map((to, j) => lerp(between[j] as Point, to, t));
        out.push(between[0] as Point);
      }
    }
    from = end;
  }
  return out;
}
