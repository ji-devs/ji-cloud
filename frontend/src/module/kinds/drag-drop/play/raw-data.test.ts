import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fromWireJson, type DragDropContent, type ModuleAssistUi, type WireJson } from "../../../../contract/index";
import { defaultDragDropContent } from "../../../../lib/module-body/drag-drop";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { item, target, TRACE } from "./base/testing";
import { decodeRaw } from "./raw-data";

const ASSIST: ModuleAssistUi = { text: "Go", audio: null, always_show: false };
const CONTENT: DragDropContent = {
  ...defaultDragDropContent("DressUp", "Chalkboard"),
  instructions: ASSIST,
  feedback: ASSIST,
  items: [item("a", "Static"), item("b", { Interactive: { audio: null, target_transform: target(1, 0).transform } })],
  item_targets: [target(1, 0)],
  target_areas: [{ trace: TRACE }],
  play_settings: { hint: "Highlight", time_limit: 30 },
};

it("reads what an editor sends", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
});

it("refuses a module without targets, which the sender leaves out", () => {
  const { item_targets: _targets, ...content } = CONTENT;
  expect(decodeRaw({ content }).ok).toBe(false);
});

it.each([["feedback"], ["target_areas"], ["play_settings"], ["mode"]])("refuses content without %s", (key) => {
  expect(decodeRaw({ content: { ...CONTENT, [key]: undefined } }).ok).toBe(false);
});

it("refuses an unknown kind of item", () => {
  expect(decodeRaw({ content: { ...CONTENT, items: [{ ...item("a", "Static"), kind: "Movable" }] } }).ok).toBe(false);
});

/** What the old editor's preview sent for a module without targets (the golden of the wire contract). */
function golden(): { content: Record<string, unknown> } {
  const { messages } = JSON.parse(readFileSync("src/contract/wire/fixtures/iframe-messages.json", "utf8")) as { messages: { name: string; value: WireJson }[] };
  const found = messages.find(({ name }) => name === "raw-data-drag-drop");
  if (found === undefined) throw new Error("no golden");
  return (fromWireJson(found.value) as { data: { content: Record<string, unknown> } }).data;
}

it("refuses the golden message only because it has no targets", () => {
  const { content } = golden();
  expect(content).not.toHaveProperty("item_targets");
  expect(decodeRaw({ content }).ok).toBe(false);
  expect(decodeRaw({ content: { ...content, item_targets: [] } })).toMatchObject({ ok: true });
});

it.each(rawDataRows("drag-drop").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});
