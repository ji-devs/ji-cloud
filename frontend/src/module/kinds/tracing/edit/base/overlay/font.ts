// One outline for each letter of a font's main script, in the 1000 × 1000 glyph box. The font is read in the browser and never
// uploaded.
//
// Owns: elements/src/module/tracing/edit/font.ts. Consumers: tracing-add-language.tsx. Cases: font.test.ts.
import { parse } from "opentype.js";
import { MAX_OUTLINE_BYTES } from "../../../../../../lib/tracing-alphabet";

export interface FontGlyph {
  readonly label: string;
  /** Null for a script without case. */
  readonly case: "upper" | "lower" | null;
  /** SVG path data in the 1000 box, with the baseline at 780. */
  readonly outline: string;
}

export interface FontResult {
  /** "" when no letters were found. */
  readonly script: string;
  readonly glyphs: readonly FontGlyph[];
  /** Capital and small letters were found. */
  readonly hasBothCases: boolean;
}

/** What is read of a font: the part of opentype.js 1.3.4's Font that this file calls. */
export interface ParsedFont {
  readonly unitsPerEm: number;
  /** Nothing for a font without any glyph. */
  charToGlyph(char: string): ParsedGlyph | null | undefined;
}

export interface ParsedGlyph {
  /** 0 is the glyph for a character that the font does not have. */
  readonly index: number;
  readonly advanceWidth?: number | undefined;
  readonly path?: { readonly commands: readonly unknown[] } | undefined;
  getPath(x: number, y: number, fontSize: number): { toPathData(decimalPlaces: number): string };
}

type Range = readonly [number, number];

interface Block {
  readonly name: string;
  readonly upper?: Range;
  readonly lower?: Range;
  readonly letters?: Range;
}

/** The letters of common scripts. */
const BLOCKS: readonly Block[] = [
  { name: "Cyrillic", upper: [0x0410, 0x042f], lower: [0x0430, 0x044f] },
  { name: "Greek", upper: [0x0391, 0x03a9], lower: [0x03b1, 0x03c9] },
  { name: "Armenian", upper: [0x0531, 0x0556], lower: [0x0561, 0x0586] },
  { name: "Hebrew", letters: [0x05d0, 0x05ea] },
  { name: "Arabic", letters: [0x0627, 0x064a] },
  { name: "Georgian", letters: [0x10d0, 0x10fa] },
  { name: "Devanagari", letters: [0x0905, 0x0939] },
  { name: "Bengali", letters: [0x0985, 0x09b9] },
  { name: "Thai", letters: [0x0e01, 0x0e2e] },
  { name: "Hangul", letters: [0x3131, 0x314e] },
  { name: "Hiragana", letters: [0x3041, 0x3096] },
  { name: "Katakana", letters: [0x30a1, 0x30fa] },
  { name: "Latin", upper: [0x0041, 0x005a], lower: [0x0061, 0x007a] },
];

export const MAX_FONT_BYTES = 10 * 1024 * 1024;
const EM_UNITS = 700;
const BASELINE = 780;

/** Letters outside their block's range, by the letter they come after: Ё after Е, ё after е. */
const EXTRA_AFTER: ReadonlyMap<number, number> = new Map([
  [0x0415, 0x0401],
  [0x0435, 0x0451],
]);
/** In a range but not a letter: the Arabic tatweel. */
const NOT_LETTERS: ReadonlySet<number> = new Set([0x0640]);

/** Reads .ttf, .otf and .woff bytes; throws when they are not a font. */
export function parseFont(bytes: ArrayBuffer): ParsedFont {
  return parse(bytes);
}

function codesOf(range: Range | undefined): number[] {
  if (range === undefined) return [];
  const [first, last] = range;
  const codes: number[] = [];
  for (let code = first; code <= last; code++) {
    if (NOT_LETTERS.has(code)) continue;
    codes.push(code);
    const extra = EXTRA_AFTER.get(code);
    if (extra !== undefined) codes.push(extra);
  }
  return codes;
}

function presentIn(font: ParsedFont, range: Range | undefined): number[] {
  return codesOf(range).filter((code) => {
    const glyph = font.charToGlyph(String.fromCodePoint(code));
    return glyph != null && glyph.index !== 0 && glyph.path !== undefined && glyph.path.commands.length > 0;
  });
}

/** Centered by its advance width; one em is EM_UNITS for the whole font. Null when it is too large even without decimals. */
function outlineFor(font: ParsedFont, code: number): string | null {
  const glyph = font.charToGlyph(String.fromCodePoint(code));
  if (glyph == null) return null;
  const width = (glyph.advanceWidth || font.unitsPerEm) * (EM_UNITS / font.unitsPerEm);
  const path = glyph.getPath((1000 - width) / 2, BASELINE, EM_UNITS);
  return [1, 0].map((digits) => path.toPathData(digits)).find((data) => data.length <= MAX_OUTLINE_BYTES) ?? null;
}

/** The letters of the script with the most of them. Latin only when there is no other. */
export function readFont(font: ParsedFont): FontResult {
  const found = BLOCKS.map(({ name, upper, lower, letters }) => {
    const present = { upper: presentIn(font, upper), lower: presentIn(font, lower), letters: presentIn(font, letters) };
    return { name, ...present, count: present.upper.length + present.lower.length + present.letters.length };
  }).filter(({ count }) => count > 0);
  const others = found.filter(({ name }) => name !== "Latin").sort((a, b) => b.count - a.count);
  const best = others[0] ?? found[0];
  if (best === undefined) return { script: "", glyphs: [], hasBothCases: false };

  const outlines = (codes: readonly number[], letterCase: FontGlyph["case"]): FontGlyph[] =>
    codes.flatMap((code) => {
      const outline = outlineFor(font, code);
      return outline === null || outline === "" ? [] : [{ label: String.fromCodePoint(code), case: letterCase, outline }];
    });
  const hasBothCases = best.upper.length > 0 && best.lower.length > 0;
  const glyphs =
    best.letters.length > 0
      ? outlines(best.letters, null)
      : [...outlines(best.upper, hasBothCases ? "upper" : null), ...outlines(best.lower, hasBothCases ? "lower" : null)];
  return { script: best.name, glyphs, hasBothCases };
}
