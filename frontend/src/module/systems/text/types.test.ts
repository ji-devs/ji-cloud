// The control types and their decoding: ./types.ts.
import { expect, test } from "vitest";
import { decodeControls, DEFAULT_CONTROLLER_STATE, fontFromCss, fontToCss, keyLevel, CONTROL_NAMES, type ControlsReport } from "./types";

const report = (over: Partial<ControlsReport> = {}): ControlsReport => ({ ...DEFAULT_CONTROLLER_STATE, color: null, highlightColor: null, boxColor: null, ...over });

test("a font of one or two families, both ways", () => {
  for (const [font, css] of [["Roboto Slab - Regular", '"Roboto Slab - Regular"'], ["Shesek FM Regular, Architects Daughter - Regular", '"Shesek FM Regular", "Architects Daughter - Regular"']] as const) {
    expect(fontToCss(font)).toBe(css);
    expect(fontFromCss(css)).toBe(font);
  }
});

test("a theme's own list loses its first and last quote only (PB-Q-text-06)", () => {
  expect(fontFromCss("'A','B'")).toBe("A','B");
  expect(fontFromCss("Arial")).toBe("ria");
  expect(fontFromCss('""')).toBe("");
});

test("a font too short to unquote crashes", () => {
  for (const css of ["", "a", "אב"]) expect(() => fontFromCss(css)).toThrow();
});

test("a report decodes with every field", () => {
  expect(decodeControls(report({ color: "#FF0000FF", fontSize: 255, italic: true }))).toEqual({
    ok: true,
    value: { ...DEFAULT_CONTROLLER_STATE, color: "#FF0000FF", highlightColor: null, boxColor: null, fontSize: 255, italic: true },
  });
});

test.each([
  ["fontSize", 256], ["fontSize", 12.5], ["fontSize", -1], ["fontSize", "24"], ["weight", 65536], ["weight", "bold"], ["element", "H3"], ["align", "Justify"],
  ["font", null], ["color", 5], ["highlightColor", {}], ["boxColor", false], ["italic", "true"], ["underline", 1],
] as const)("%s %j does not decode", (key, value) => {
  expect(decodeControls(report({ [key]: value })).ok).toBe(false);
});

test("where each control is stored", () => {
  expect(CONTROL_NAMES.filter((name) => keyLevel(name) !== "leaf").map((name) => [name, keyLevel(name)])).toEqual([["align", "element"], ["boxColor", "root"]]);
});
