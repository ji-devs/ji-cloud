// Two-way fixture tests of the stored WysiwygValue strings: typed value -> JSON.stringify equals the golden byte for
// byte, golden -> parse -> the typed value; the readers' text extraction matches the old renderer. Runs under
// node --test and vitest (testing.ts). The typed mirror is a literal of each golden and the writer is
// JSON.stringify, so the byte test mainly pins key order; the check that the goldens fit the hand-written types is
// tsc on fixtures/wysiwyg.ts.
import assert from "node:assert/strict";
import * as typed from "./fixtures/wysiwyg.ts";
import { readFixture, test } from "./testing.ts";
import {
  createWysiwygValue,
  emptyRendererValue,
  extractWysiwygText,
  parseWysiwygValue,
  stringifyWysiwygValue,
  wysiwygRendererText,
  wysiwygValueFromStr,
  WysiwygValueError,
  type WysiwygValue,
} from "./wysiwyg.ts";

type Fixture = {
  rust: { name: string; value: string; parsesAsJson: boolean }[];
  controls: { name: string; key: string; value: unknown }[];
  readers: { name: string; value: string; renderer: { textValue: string } | { thrown: string }; extract: { text: string } | { thrown: string } }[];
  editor: { name: string; initial: string | null; value: string; changes: string[]; thrown: string[]; renderer: { textValue: string }; extractText: string }[];
};
const fx = readFixture("wysiwyg.json") as Fixture;
const editorEmpty = (): WysiwygValue => createWysiwygValue("", "H1");

for (const e of fx.editor) {
  const mirror = (typed.editor as Record<string, WysiwygValue>)[e.name];
  test(`editor ${e.name}: typed value -> bytes equal the golden`, () => {
    assert.ok(mirror !== undefined);
    assert.equal(stringifyWysiwygValue(mirror), e.value);
  });
  test(`editor ${e.name}: golden -> parse -> typed value; the renderer's text`, () => {
    const parsed = parseWysiwygValue(e.value, editorEmpty);
    assert.deepStrictEqual(parsed, mirror);
    assert.equal(wysiwygRendererText(e.value), e.renderer.textValue);
    assert.equal(extractWysiwygText(e.value), e.extractText);
    if (e.changes.length > 0) assert.equal(e.changes.at(-1), e.value);
  });
}

for (const r of fx.rust) {
  test(`rust ${r.name}: the format string reproduces the golden`, () => {
    const parsed = r.parsesAsJson ? (JSON.parse(r.value) as WysiwygValue) : undefined;
    if (parsed !== undefined) {
      assert.deepStrictEqual(parsed, (typed.rust as Record<string, WysiwygValue>)[r.name]);
      assert.equal(stringifyWysiwygValue(parsed), r.value);
      const leaf = parsed.content[0]?.children[0];
      assert.ok(leaf?.text !== undefined && leaf.element !== undefined);
      assert.equal(wysiwygValueFromStr(leaf.text, leaf.element), r.value);
    } else {
      assert.equal(wysiwygValueFromStr('say "hi"', "H1"), r.value);
      assert.throws(() => JSON.parse(r.value));
    }
  });
}

test("empty values: the editor's clearValue / empty string and the renderer's default", () => {
  const cleared = fx.editor.find((e) => e.name === "clear-value");
  const empty = fx.editor.find((e) => e.name === "empty-string");
  assert.equal(stringifyWysiwygValue(createWysiwygValue("", "H1")), cleared?.value);
  assert.equal(stringifyWysiwygValue(parseWysiwygValue("", editorEmpty)), empty?.value);
  assert.deepStrictEqual(parseWysiwygValue("", emptyRendererValue), { version: "0.1.0", content: [] });
});

test("element changes throw and leave italic in place; every other control does not throw", () => {
  for (const e of fx.editor) {
    const setsElement = e.name.startsWith("control-element-") || e.name === "element-resets-leaf-marks" || e.name === "all-controls" || e.name === "two-paragraphs-element-h2";
    assert.equal(e.thrown.length > 0, setsElement, e.name);
  }
  const marks = (typed.editor as Record<string, WysiwygValue>)["element-resets-leaf-marks"];
  const leaf = marks?.content[0]?.children[0];
  assert.deepStrictEqual(Object.keys(leaf ?? {}), ["text", "element", "italic"]);
  assert.equal(leaf?.element, "P1");
  assert.equal(leaf?.italic, true);
});

test("no stored value has a direction key or a null", () => {
  for (const e of fx.editor) {
    assert.ok(!e.value.includes("direction"), e.name);
    assert.ok(!e.value.includes("null"), e.name);
  }
});

test("strings the old readers could not walk are refused", () => {
  for (const bad of ['{"version":"0.1.0"}', '{"version":"0.1.0","content":[{"children":"x"}]}', '{"version":"0.1.0","content":[{"children":[{"text":1}]}]}', "not json"]) {
    assert.throws(() => parseWysiwygValue(bad, editorEmpty), WysiwygValueError, bad);
  }
  const quote = fx.rust.find((r) => !r.parsesAsJson);
  assert.ok(quote);
  assert.throws(() => parseWysiwygValue(quote.value, editorEmpty), WysiwygValueError);
});

// Stored strings no old writer produces: the old renderer and classroom extraction read leaves whose text is a
// number, a boolean or null, where the old editor (Slate) refused them.
for (const r of fx.readers) {
  test(`reader ${r.name}: the renderer's textValue and extract_wysiwyg_text read it as the old ones did`, () => {
    const rendered = "thrown" in r.renderer ? null : r.renderer.textValue;
    if (rendered === null) assert.throws(() => wysiwygRendererText(r.value), WysiwygValueError);
    else assert.equal(wysiwygRendererText(r.value), rendered);
    if ("thrown" in r.extract) assert.throws(() => extractWysiwygText(r.value), WysiwygValueError);
    else assert.equal(extractWysiwygText(r.value), r.extract.text);
  });
  test(`reader ${r.name}: the editor-side guard refuses it, as the old Slate editor did`, () => {
    assert.throws(() => parseWysiwygValue(r.value, editorEmpty), WysiwygValueError);
  });
}
