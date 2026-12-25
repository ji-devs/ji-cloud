// Sample items for the debug pages of the editor and the player: three English letters, a Hebrew cursive letter and an
// uploaded shape.
//
// Owns: _common/src/debug.rs. Consumers: play/debug.ts, edit/debug.ts. Cases: common/built-in-glyphs.test.ts.
import type { TraceItem } from "../../../contract/index";
import { findGlyph, glyphRange, glyphSetForSource, glyphToItem } from "../../systems/tracing/glyphs";
import { newItem } from "../../systems/tracing/trace-item";

/** A picture of the global library, the guide of the uploaded shape. */
const DEBUG_IMAGE_ID = "9da11e0a-c17b-11eb-b863-570eea18a3bd";
const HOUSE_LANE_WIDTH = 140;

const debugId = (index: number): string => `00000000-0000-0000-0000-0000${(0x7ac1_0000 + index).toString(16)}`;

export function sampleItems(): TraceItem[] {
  const upper = glyphRange(glyphSetForSource("English", "Upper"), "A", "C").map((glyph, i) => glyphToItem(glyph, debugId(i)));
  const lamed = findGlyph(glyphSetForSource("HebrewCursive", "Upper"), "ל");
  const house = newItem(debugId(0x20), "House", [{ path: "M250 800 L250 450 L500 220 L750 450 L750 800" }, { path: "M250 800 L750 800" }], HOUSE_LANE_WIDTH);
  return [
    ...upper,
    ...(lamed === undefined ? [] : [glyphToItem(lamed, debugId(0x10))]),
    { ...house, guide: { Image: { id: DEBUG_IMAGE_ID, lib: "Global", kind: "png" } } },
  ];
}
