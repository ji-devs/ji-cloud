// The built-in glyphs, with the cases of entry/module/tracing/_common/src/glyphs.rs.
import { expect, it } from "vitest";
import { flatten, parsePath } from "../../../lib/module-body/tracing/path";
import { validateItem } from "../../../lib/module-body/tracing/validation";
import { findGlyph, GLYPH_SETS, glyphRange, glyphSetForSource, glyphToItem, isRtl } from "./glyphs";

const ALL = GLYPH_SETS.flatMap(({ glyphSet }) => glyphSet.glyphs.map((glyph) => ({ name: `${glyphSet.set}:${glyph.label}`, glyph })));
function flat(path: string, step: number) {
  const parsed = parsePath(path);
  if (!parsed.ok) throw new Error(path);
  return flatten(parsed.value, step);
}

it("has every set, with its glyphs once", () => {
  expect(GLYPH_SETS.map(({ glyphSet }) => [glyphSet.set, glyphSet.glyphs.length, isRtl(glyphSet)])).toEqual([
    ["english_upper", 26, false],
    ["english_lower", 26, false],
    ["hebrew_print", 27, true],
    ["hebrew_cursive", 27, true],
    ["numbers", 10, false],
    ["shapes", 8, false],
  ]);
  expect(new Set(ALL.map(({ name }) => name)).size).toBe(ALL.length);
});

it("every glyph is valid and keeps its margin", () => {
  for (const { name, glyph } of ALL) {
    expect(validateItem(glyphToItem(glyph, "")).ok, name).toBe(true);
    const margin = glyph.lane_width / 2 + 20;
    const points = glyph.strokes.flatMap((path) => flat(path, 4));
    expect(points.every(({ x, y }) => Math.min(x, y) >= margin && Math.max(x, y) <= 1000 - margin), name).toBe(true);
  }
});

it("a range has both ends, either way round", () => {
  const set = glyphSetForSource("English", "Upper");
  const labels = (from: string, to: string) => glyphRange(set, from, to).map((glyph) => glyph.label);
  expect([labels("A", "C"), labels("C", "A"), labels("A", "?")]).toEqual([["A", "B", "C"], ["A", "B", "C"], []]);
  expect(findGlyph(glyphSetForSource("English", "Lower"), "A")).toBeUndefined();
  expect(glyphSetForSource("Shapes", "Lower").set).toBe("shapes");
});
