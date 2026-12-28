// The control types and their decoding: ./types.ts.
import { expect, test } from "vitest";
import { decodeControls, DEFAULT_CONTROLLER_STATE, fontFromCss, fontToCss, INITIAL_CONTROLS, isSameControl, keyLevel, CONTROL_NAMES, type ControlsReport } from "./types";

const report = (over: Partial<ControlsReport> = {}): ControlsReport => ({ ...DEFAULT_CONTROLLER_STATE, color: null, highlightColor: null, boxColor: null, ...over });

test("a font of one or two families, both ways", () => {
  for (const [font, css] of [["Roboto Slab - Regular", '"Roboto Slab - Regular"'], ["Shesek FM Regular, Architects Daughter - Regular", '"Shesek FM Regular", "Architects Daughter - Regular"']] as const) {
    expect(fontToCss(font)).toBe(css);
    expect(fontFromCss(css)).toBe(font);
  }
});

test("a theme's own list, in single quotes, reads the same", () => {
  expect(fontFromCss("'A','B'")).toBe("A, B");
  expect(["Arial", "", "a", "אב"].map(fontFromCss)).toEqual(["Arial", "", "a", "אב"]);
});

test("values that look the same are the same, however they are written", () => {
  expect(isSameControl("font", '"A", "B"', "'A','B'")).toBe(true);
  expect(isSameControl("font", '"A"', "'B'")).toBe(false);
  expect(isSameControl("color", "#AABBCCFF", "#aabbcc")).toBe(true);
  expect(isSameControl("color", "#AABBCC00", "#aabbcc")).toBe(false);
  expect(isSameControl("fontSize", 40, 40)).toBe(true);
});

test("a report decodes with every field", () => {
  expect(decodeControls(report({ color: "#FF0000FF", fontSize: 300, italic: true }))).toEqual({
    ...DEFAULT_CONTROLLER_STATE, font: "Roboto Slab - Regular", color: "#FF0000FF", highlightColor: null, boxColor: null, fontSize: 300, italic: true,
  });
  expect(decodeControls(report({ fontSize: 12.5 })).fontSize).toBe(12.5);
});

test("what is no value of its control shows as the default", () => {
  expect(decodeControls({ font: null, element: "H3", weight: "bold", align: "Justify", fontSize: -1, color: "red", highlightColor: {}, boxColor: false, italic: "true", underline: 1 })).toEqual(INITIAL_CONTROLS);
});

test("where each control is stored", () => {
  expect(CONTROL_NAMES.filter((name) => keyLevel(name) !== "leaf").map((name) => [name, keyLevel(name)])).toEqual([["align", "element"], ["boxColor", "root"]]);
});
