// The built-in glyphs through this kind's geometry and scoring, with the cases of _common/src/glyphs.rs and debug.rs.
import { expect, it } from "vitest";
import { flatten, parsePath } from "../../../../lib/module-body/tracing/path";
import { validateItem } from "../../../../lib/module-body/tracing/validation";
import { GLYPH_SETS, glyphStrokes, glyphToItem } from "../../../systems/tracing/glyphs";
import { DOT_RATIO } from "../config";
import { sampleItems } from "../sample-items";
import { expectedStrokes, lineLength, resample } from "./geometry";
import { createTry, pointerDown, pointerMove, pointerUp } from "./scoring";

const ALL = GLYPH_SETS.flatMap(({ glyphSet }) => glyphSet.glyphs.map((glyph) => ({ name: `${glyphSet.set}:${glyph.label}`, glyph })));
function flat(path: string, step: number) {
  const parsed = parsePath(path);
  if (!parsed.ok) throw new Error(path);
  return flatten(parsed.value, step);
}

it("only i and j have dots", () => {
  const dotted = ALL.filter(({ glyph }) => expectedStrokes(glyphStrokes(glyph)).some((line) => lineLength(line) < glyph.lane_width * DOT_RATIO));
  expect(dotted.map(({ name }) => name)).toEqual(["english_lower:i", "english_lower:j"]);
});

it("replaying every glyph's own strokes scores 100, also when strict", () => {
  for (const { name, glyph } of ALL) {
    const state = createTry(glyphToItem(glyph, ""), "Strict", "StopAndShowStart");
    for (const path of glyph.strokes) {
      resample(flat(path, 2), 2).forEach((p, i) => void (i === 0 ? pointerDown(state, p, 0) : pointerMove(state, p)));
      pointerUp(state);
    }
    expect(state.finished, name).toEqual({ inside: 100, order: 100, score: 100 });
  }
}, 60_000);

it("the sample items are valid", () => {
  const items = sampleItems();
  expect(items.map((item) => [item.id.slice(-8), item.label, validateItem(item).ok])).toEqual([
    ["7ac10000", "A", true],
    ["7ac10001", "B", true],
    ["7ac10002", "C", true],
    ["7ac10010", "ל", true],
    ["7ac10020", "House", true],
  ]);
});
