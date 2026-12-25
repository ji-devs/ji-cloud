import { expect, it } from "vitest";
import type { ModuleAssistUi, TappingBoardContent } from "../../../../contract/index";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { AUDIO, defaultContent, ellipse } from "./base/testing";
import { decodeRaw } from "./raw-data";

const ASSIST: ModuleAssistUi = { text: "Go", audio: null, always_show: false };
const DEFAULT = defaultContent("Comic");
const CONTENT: TappingBoardContent = {
  ...DEFAULT,
  base: { ...DEFAULT.base, instructions: ASSIST, feedback: ASSIST },
  traces: [ellipse({ audio: AUDIO, text: "Cat" }), ellipse({ kind: "Wrong" })],
  play_settings: { hint: "Highlight", next: "SelectAll" },
};

it("reads what an editor sends", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
});

it.each(["base", "editor_state", "mode", "traces", "play_settings"])("refuses content without %s", (key) => {
  expect(decodeRaw({ content: { ...CONTENT, [key]: undefined } }).ok).toBe(false);
});

it.each([{ hint: "Shown", next: "SelectAll" }, { hint: "None", next: "SelectSome" }, { hint: "None" }])("refuses the play settings %o", (play_settings) => {
  expect(decodeRaw({ content: { ...CONTENT, play_settings } }).ok).toBe(false);
});

it.each(rawDataRows("tapping-board").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});
