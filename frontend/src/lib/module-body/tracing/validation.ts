// The rules a tracing item has to follow, and their limits.
//
// Copies shared/rust/src/domain/module/body/tracing/validation.rs and the limits of tracing.rs that it checks. The error
// texts (Display) have no copy: no frontend code shows them. Used by: index.ts, module/kinds/tracing.
// External contract: the server applies the same rules when it stores an alphabet's glyphs.
// Checked by: tracing.test.ts against contract/generated/fixtures/tracing-validation.json.
import type { Result, Stroke, TraceItem } from "../../../contract/index";
import { distance, flatten, parsePath, type PathError, type Point } from "./path";

/** Narrowest lane a teacher can pick, in glyph units (tracing.rs:29). */
export const MIN_LANE_WIDTH = 60;
/** Widest lane a teacher can pick, in glyph units (tracing.rs:31). */
export const MAX_LANE_WIDTH = 260;
/** Size of the square glyph box, in glyph units (tracing.rs:33). */
export const GLYPH_BOX = 1000;
/** Most strokes one item can have */
export const MAX_STROKES_PER_ITEM = 12;
/** Longest label, in characters */
export const MAX_LABEL_CHARS = 20;
/** Largest stroke path, in bytes (checked before parsing) */
export const MAX_STROKE_PATH_BYTES = 20 * 1024;

/** ValidationError. `stroke` is the index of the stroke. */
export type ValidationError =
  | { readonly kind: "Path"; readonly stroke: number; readonly error: PathError }
  | { readonly kind: "PathTooLong" | "TooShort" | "OutOfBox"; readonly stroke: number }
  | { readonly kind: "NoStrokes" | "TooManyStrokes" | "Label" | "LaneWidth" };

type Validated = Result<null, ValidationError>;
const VALID: Validated = { ok: true, value: null };
const refuse = (error: ValidationError): Validated => ({ ok: false, error });

const inBox = ({ x, y }: Point): boolean => x >= 0 && x <= GLYPH_BOX && y >= 0 && y <= GLYPH_BOX;

/** validate_stroke_at: the path parses, has at least 2 distinct points and stays inside the 1000 box. */
function validateStrokeAt(stroke: number, { path }: Stroke): Validated {
  if (new TextEncoder().encode(path).length > MAX_STROKE_PATH_BYTES) return refuse({ kind: "PathTooLong", stroke });
  const parsed = parsePath(path);
  if (!parsed.ok) return refuse({ kind: "Path", stroke, error: parsed.error });
  const points = flatten(parsed.value, 8);
  if (!points.some((point) => distance(point, parsed.value.start) > 0)) return refuse({ kind: "TooShort", stroke });
  return points.every(inBox) ? VALID : refuse({ kind: "OutOfBox", stroke });
}

/** validate_label: not blank and at most MAX_LABEL_CHARS code points, counted untrimmed, as stored. */
function validateLabel(label: string): Validated {
  const isValid = /\P{White_Space}/u.test(label) && [...label].length <= MAX_LABEL_CHARS;
  return isValid ? VALID : refuse({ kind: "Label" });
}

/** validate_lane_width */
function validateLaneWidth(laneWidth: number): Validated {
  const width = Math.fround(laneWidth);
  return width >= MIN_LANE_WIDTH && width <= MAX_LANE_WIDTH ? VALID : refuse({ kind: "LaneWidth" });
}

/** validate_strokes: 1 to MAX_STROKES_PER_ITEM, each valid; the first problem. */
function validateStrokes(strokes: readonly Stroke[]): Validated {
  if (strokes.length === 0) return refuse({ kind: "NoStrokes" });
  if (strokes.length > MAX_STROKES_PER_ITEM) return refuse({ kind: "TooManyStrokes" });
  for (const [index, stroke] of strokes.entries()) {
    const validated = validateStrokeAt(index, stroke);
    if (!validated.ok) return validated;
  }
  return VALID;
}

/** validate_item: the label, then the lane width, then the strokes. */
export function validateItem(item: Pick<TraceItem, "label" | "lane_width" | "strokes">): Validated {
  const label = validateLabel(item.label);
  if (!label.ok) return label;
  const laneWidth = validateLaneWidth(item.lane_width);
  return laneWidth.ok ? validateStrokes(item.strokes) : laneWidth;
}
