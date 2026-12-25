// A shared alphabet: which of its letters are ready, and the rules for a new one and for a letter's strokes.
//
// Owns: shared/rust/src/domain/tracing_alphabet.rs (ready_count, is_ready, the validate functions of the two requests and the
// error texts that the "Add another language" dialog shows). The server applies the same rules to what it stores.
// Consumers: module/kinds/tracing/edit. Cases: tracing-alphabet.test.ts.
import type { Result, Stroke, TracingAlphabet, TracingAlphabetCreateRequest, TracingGlyph, TracingGlyphUpdateRequest } from "../contract/index";
import { MAX_LABEL_CHARS, MAX_LANE_WIDTH, MIN_LANE_WIDTH, validateItem } from "./module-body/tracing/validation";

/** Longest name, in characters. */
export const MAX_ALPHABET_NAME_CHARS = 40;
/** Most letters one alphabet can hold. */
export const MAX_ALPHABET_GLYPHS = 200;
/** Largest outline path, in bytes. */
export const MAX_OUTLINE_BYTES = 20 * 1024;

/** A stroke and a label that follow the rules: they stand in when only the other parts are checked. */
const VALID_STROKES: Stroke[] = [{ path: "M0 0 L10 10" }];
const VALID_LABEL = "A";

/** Empty strokes: not drawn yet. */
export function isGlyphReady(glyph: Pick<TracingGlyph, "strokes">): boolean {
  return glyph.strokes.length > 0;
}

export function readyCount(alphabet: Pick<TracingAlphabet, "glyphs">): number {
  return alphabet.glyphs.filter(isGlyphReady).length;
}

/** The name, the number of letters, then each letter's label, lane width and outline size. The error is the text to show. */
export function validateAlphabet({ name, glyphs }: TracingAlphabetCreateRequest): Result<null, string> {
  // Not blank, and counted untrimmed, as stored.
  if (!/\P{White_Space}/u.test(name) || [...name].length > MAX_ALPHABET_NAME_CHARS) {
    return { ok: false, error: `name must be 1 to ${MAX_ALPHABET_NAME_CHARS} characters` };
  }
  if (glyphs.length === 0 || glyphs.length > MAX_ALPHABET_GLYPHS) return { ok: false, error: `an alphabet needs 1 to ${MAX_ALPHABET_GLYPHS} letters` };
  for (const [index, { label, lane_width, guide }] of glyphs.entries()) {
    const valid = validateItem({ label, lane_width, strokes: VALID_STROKES });
    if (!valid.ok) {
      const rule =
        valid.error.kind === "Label" ? `label must be 1 to ${MAX_LABEL_CHARS} characters` : `lane width must be between ${MIN_LANE_WIDTH} and ${MAX_LANE_WIDTH}`;
      return { ok: false, error: `letter ${index + 1}: ${rule}` };
    }
    if ("Outline" in guide && new TextEncoder().encode(guide.Outline).length > MAX_OUTLINE_BYTES) {
      return { ok: false, error: `letter ${index + 1}: outline is too large` };
    }
  }
  return { ok: true, value: null };
}

/** The lane width, and the strokes when there are any. */
export function isGlyphUpdateValid({ strokes, lane_width }: TracingGlyphUpdateRequest): boolean {
  return validateItem({ label: VALID_LABEL, lane_width, strokes: strokes.length === 0 ? VALID_STROKES : strokes }).ok;
}
