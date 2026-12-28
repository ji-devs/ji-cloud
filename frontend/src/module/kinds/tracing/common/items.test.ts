import { expect, it } from "vitest";
import { boardInk } from "./board";
import { allowsAnother, hasCase, nounForSource } from "./items";
import { colorHex, PENCIL_COLORS } from "./palette";

it("limits the tries", () => {
  expect([allowsAnother("Unlimited", 100), allowsAnother({ Limited: 3 }, 2), allowsAnother({ Limited: 3 }, 3)]).toEqual([true, true, false]);
});

it("names the items of a source", () => {
  const builtIn = (["English", "HebrewPrint", "HebrewCursive", "Numbers", "Shapes"] as const).map((set) => [nounForSource({ BuiltIn: { set, case: "Upper" } }), hasCase(set)]);
  expect(builtIn).toEqual([["Letter", true], ["Letter", false], ["Letter", false], ["Number", false], ["Shape", false]]);
  expect(nounForSource("Upload")).toBe("Shape");
  expect(nounForSource({ SharedAlphabet: { id: "1", case: "Lower" } })).toBe("Letter");
});

it("gives the board flat triples with one decimal", () => {
  const ink = boardInk([{ color: 2, points: [{ p: { x: 1.25, y: 2 }, off: true }, { p: { x: 3, y: 4 }, off: false }] }]);
  expect(ink).toEqual([{ color: 2, points: [Math.fround(1.3), 2, 1, 3, 4, 0] }]);
});

it("each color is at its id, and an unknown one is blue", () => {
  expect(PENCIL_COLORS.map((color) => color.id)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect([colorHex(6), colorHex(9)]).toEqual(["#e0aa1a", "#2565d5"]);
});
