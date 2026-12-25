// Two-way fixture tests of frontend/config/themes.json: the real file reads as Rust's Themes and writes back to
// the same JSON, and the reader fails where serde fails. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "./testing.ts";
import { decodeThemeConfigs, parseThemeColor, ThemeConfigError, tryDecodeThemeConfigs, type ThemeConfig } from "./themes.ts";

// The config file is read, not imported: it lives outside src and is the one copy.
const configDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../config");
const themesJson: unknown = JSON.parse(readFileSync(path.join(configDir, "themes.json"), "utf8"));

const blank = (): ThemeConfig => ({
  id: "blank",
  label: { en: "Blank" },
  fontFamilies: ["'Alef-Regular'"],
  colors: ["#272727", "#ffffff"],
  textEditor: {
    h1: { fontFamily: 0, fontSize: 120, fontColor: 0 },
    h2: { fontFamily: 0, fontSize: 70, fontColor: 0 },
    p1: { fontFamily: 0, fontSize: 40, fontColor: 0 },
    p2: { fontFamily: 0, fontSize: 30, fontColor: 0 },
    fontList: [],
  },
  cards: { fontColor: 0, borderColor: 1, fillColor: 1, fontFamily: 0, fontFamilyLetteringLeft: 0, fontFamilyLetteringRight: 0 },
});

test("themes.json: file -> decode -> the same JSON (every theme, every key)", () => {
  const decoded = decodeThemeConfigs(themesJson);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(decoded)), themesJson);
  assert.equal(Object.keys(decoded).length, 72);
  // Key order is kept: the CSS variables follow it.
  assert.deepStrictEqual(Object.keys(decoded), Object.keys(themesJson as object));
});

test("themes.json: typed value -> JSON -> decode is the identity", () => {
  const typed = { blank: blank(), "jigzi-red": { ...blank(), id: "jigzi-red", premium: true } };
  assert.deepStrictEqual(decodeThemeConfigs(JSON.parse(JSON.stringify(typed))), typed);
});

test("themes.json: unknown keys are dropped, premium absent stays absent", () => {
  const decoded = decodeThemeConfigs({ blank: { ...blank(), extra: 1, cards: { ...blank().cards, extra: 2 } } });
  assert.deepStrictEqual(decoded, { blank: blank() });
  assert.equal(Object.hasOwn(decoded["blank"] ?? {}, "premium"), false);
});

test("themes.json: serde failures", () => {
  const bad: [string, unknown][] = [
    ["not an object", []],
    ["missing label", { blank: { ...blank(), label: undefined } }],
    ["missing textEditor.p2", { blank: { ...blank(), textEditor: { ...blank().textEditor, p2: undefined } } }],
    ["negative index", { blank: { ...blank(), cards: { ...blank().cards, fontColor: -1 } } }],
    ["fractional index", { blank: { ...blank(), cards: { ...blank().cards, fontColor: 0.5 } } }],
    ["premium not a bool", { blank: { ...blank(), premium: "yes" } }],
    ["fontSize a string", { blank: { ...blank(), textEditor: { ...blank().textEditor, h1: { fontFamily: 0, fontSize: "1", fontColor: 0 } } } }],
    ["colour not hex", { blank: { ...blank(), colors: ["#zz0000"] } }],
    ["colour empty", { blank: { ...blank(), colors: ["#"] } }],
  ];
  for (const [name, json] of bad) {
    // JSON round trip drops the `undefined` keys, which is what a missing field is.
    const input: unknown = JSON.parse(JSON.stringify(json));
    assert.throws(() => decodeThemeConfigs(input), ThemeConfigError, name);
    const result = tryDecodeThemeConfigs(input);
    assert.equal(result.ok, false, name);
  }
});

test("hex_to_rgba8: leading #s trimmed, optional +, low 24 bits, alpha 255", () => {
  assert.deepStrictEqual(parseThemeColor("#387AF4"), { r: 0x38, g: 0x7a, b: 0xf4, a: 255 });
  assert.deepStrictEqual(parseThemeColor("##ffffff"), { r: 255, g: 255, b: 255, a: 255 });
  assert.deepStrictEqual(parseThemeColor("+0a0b0c"), { r: 10, g: 11, b: 12, a: 255 });
  assert.deepStrictEqual(parseThemeColor("ff123456"), { r: 0x12, g: 0x34, b: 0x56, a: 255 });
  assert.deepStrictEqual(parseThemeColor("fff"), { r: 0, g: 0x0f, b: 0xff, a: 255 });
  assert.throws(() => parseThemeColor("1ffffffff"), ThemeConfigError);
  assert.throws(() => parseThemeColor("-1"), ThemeConfigError);
  assert.throws(() => parseThemeColor("0x12"), ThemeConfigError);
});
