// The built-in glyph sets, from the files in glyphs/.
//
// Metrics (1000 box, y down): the baseline is at 780. Latin capitals and numbers start at 180; lowercase letters are 420
// high, ascenders 180, descenders reach 940. Hebrew letters are between 300 and 780; ל rises to 160; ק and the final forms
// descend to 940. Every center line stays at least lane_width / 2 + 20 from the edge of the box.
// Owns: _common/src/glyphs.rs. Consumers: the tracing kind (debug fixture, the editor's Content step and
// gallery), the students' studio. Cases: glyphs.test.ts; every glyph through the scoring: kinds/tracing/common/built-in-glyphs.test.ts.
import type { BuiltInSet, LetterCase, Stroke, TraceItem } from "../../../contract/index";
import type { Glyph, GlyphSet } from "./glyph-set";
import { englishLower } from "./glyphs/english-lower";
import { englishUpper } from "./glyphs/english-upper";
import { hebrewCursive } from "./glyphs/hebrew-cursive";
import { hebrewPrint } from "./glyphs/hebrew-print";
import { numbers } from "./glyphs/numbers";
import { shapes } from "./glyphs/shapes";
import { newItem } from "./trace-item";

/** A set with its heading in the gallery. */
export interface TitledGlyphSet {
  readonly title: string;
  readonly glyphSet: GlyphSet;
}

/** Every set, in the gallery's order. */
export const GLYPH_SETS: readonly TitledGlyphSet[] = [
  { title: "English (upper case)", glyphSet: englishUpper },
  { title: "English (lower case)", glyphSet: englishLower },
  { title: "Hebrew (print)", glyphSet: hebrewPrint },
  { title: "Hebrew (cursive)", glyphSet: hebrewCursive },
  { title: "Numbers", glyphSet: numbers },
  { title: "Shapes", glyphSet: shapes },
];

/** The set of a built-in source. Only English has a case. */
export function glyphSetForSource(set: BuiltInSet, letterCase: LetterCase): GlyphSet {
  switch (set) {
    case "English":
      return letterCase === "Upper" ? englishUpper : englishLower;
    case "HebrewPrint":
      return hebrewPrint;
    case "HebrewCursive":
      return hebrewCursive;
    case "Numbers":
      return numbers;
    case "Shapes":
      return shapes;
  }
}

export function isRtl(set: GlyphSet): boolean {
  return set.direction === "rtl";
}

export function findGlyph(set: GlyphSet, label: string): Glyph | undefined {
  return set.glyphs.find((glyph) => glyph.label === label);
}

/** Every glyph from `from` to `to`, both included, in the set's order, either way round. */
export function glyphRange(set: GlyphSet, from: string, to: string): readonly Glyph[] {
  const [a, b] = [from, to].map((label) => set.glyphs.findIndex((glyph) => glyph.label === label));
  if (a === undefined || b === undefined || a === -1 || b === -1) return [];
  return set.glyphs.slice(Math.min(a, b), Math.max(a, b) + 1);
}

export function glyphStrokes(glyph: Glyph): Stroke[] {
  return glyph.strokes.map((path) => ({ path }));
}

/** An item with its own copy of the glyph. */
export function glyphToItem(glyph: Glyph, id: string): TraceItem {
  return newItem(id, glyph.label, glyphStrokes(glyph), glyph.lane_width);
}
