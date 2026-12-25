// Two-way fixture tests of frontend/config/fonts.json: the real file reads as Rust's Fonts and writes back to the
// same JSON, and the reader fails where serde fails. Runs under node --test and vitest (testing.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "./testing.ts";
import { decodeFontConfigs, FontConfigError, tryDecodeFontConfigs } from "./fonts.ts";

// The config file is read, not imported: it lives outside src and is the one copy.
const configDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../config");
const fontsJson: unknown = JSON.parse(readFileSync(path.join(configDir, "fonts.json"), "utf8"));

test("fonts.json: file -> decode -> the same JSON", () => {
  const decoded = decodeFontConfigs(fontsJson);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(decoded)), fontsJson);
  assert.deepStrictEqual(Object.keys(decoded), Object.keys(fontsJson as object));
  assert.equal(Object.keys(decoded).length, 59);
});

test("fonts.json: typed value -> JSON -> decode is the identity; extra keys dropped; null range is None", () => {
  const typed = {
    "Shesek FM Regular": { file: "Shesek/shesek-regular-fm.woff2", format: "woff2", range: "U+0590-05FF, U+FB1D-FB4F" },
    "Caveat - Medium": { file: "Caveat/static/Caveat-Medium.ttf", format: "truetype" },
  };
  assert.deepStrictEqual(decodeFontConfigs(JSON.parse(JSON.stringify(typed))), typed);
  assert.deepStrictEqual(
    decodeFontConfigs({ A: { file: "a.ttf", format: "truetype", range: null, weight: 400 } }),
    { A: { file: "a.ttf", format: "truetype" } },
  );
});

test("fonts.json: serde failures", () => {
  const bad: [string, unknown][] = [
    ["not an object", "x"],
    ["font not an object", { A: [] }],
    ["missing file", { A: { format: "woff2" } }],
    ["missing format", { A: { file: "a.woff2" } }],
    ["range not a string", { A: { file: "a", format: "b", range: 1 } }],
  ];
  for (const [name, json] of bad) {
    assert.throws(() => decodeFontConfigs(json), FontConfigError, name);
    assert.equal(tryDecodeFontConfigs(json).ok, false, name);
  }
});
