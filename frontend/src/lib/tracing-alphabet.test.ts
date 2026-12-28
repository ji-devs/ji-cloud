import { expect, it } from "vitest";
import type { TracingAlphabetCreateRequest, TracingGlyphCreate } from "../contract/index";
import { isGlyphUpdateValid, readyCount, validateAlphabet } from "./tracing-alphabet";

const glyph = (changes: Partial<TracingGlyphCreate> = {}): TracingGlyphCreate => ({ label: "Б", case: null, guide: { Outline: "M0 0 L10 10" }, lane_width: 160, ...changes });
const request = (name: string, glyphs: TracingGlyphCreate[]): TracingAlphabetCreateRequest => ({ name, direction: "ltr", source: "Font", has_case: false, glyphs });
const errorOf = (name: string, glyphs: TracingGlyphCreate[]): string | null => {
  const valid = validateAlphabet(request(name, glyphs));
  return valid.ok ? null : valid.error;
};

it.each<[string, TracingGlyphCreate[], string | null]>([
  ["Russian", [glyph()], null],
  ["x".repeat(40), Array.from({ length: 200 }, () => glyph()), null],
  ["  ", [glyph()], "name must be 1 to 40 characters"],
  ["x".repeat(41), [], "name must be 1 to 40 characters"],
  [" ".repeat(20) + "Russian" + " ".repeat(20), [glyph()], "name must be 1 to 40 characters"],
  ["Russian", [], "an alphabet needs 1 to 200 letters"],
  ["Russian", Array.from({ length: 201 }, () => glyph()), "an alphabet needs 1 to 200 letters"],
  ["Russian", [glyph(), glyph({ label: "x".repeat(21), lane_width: 10 })], "letter 2: label must be 1 to 20 characters"],
  ["Russian", [glyph({ lane_width: 261 })], "letter 1: lane width must be between 60 and 260"],
  ["Russian", [glyph({ guide: { Outline: "é".repeat(10 * 1024) } })], null],
  ["Russian", [glyph({ guide: { Outline: "é".repeat(10 * 1024) + "x" } })], "letter 1: outline is too large"],
])("checks a new alphabet %#", (name, glyphs, error) => {
  expect(errorOf(name, glyphs)).toBe(error);
});

it("saves a letter without strokes, and refuses strokes and lanes that break the rules", () => {
  const path = "M100 100 L900 900";
  expect([
    isGlyphUpdateValid({ strokes: [], lane_width: 160 }),
    isGlyphUpdateValid({ strokes: [{ path }], lane_width: 60 }),
    isGlyphUpdateValid({ strokes: [], lane_width: 59 }),
    isGlyphUpdateValid({ strokes: [{ path: "M100 100 L100 100" }], lane_width: 160 }),
    isGlyphUpdateValid({ strokes: Array.from({ length: 13 }, () => ({ path })), lane_width: 160 }),
  ]).toEqual([true, true, false, false, false]);
});

it("counts the letters that have strokes", () => {
  const drawn = { ...glyph(), order: 0, strokes: [{ path: "M0 0 L10 10" }] };
  expect(readyCount({ glyphs: [drawn, { ...drawn, strokes: [] }, drawn] })).toBe(2);
});
