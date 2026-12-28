import { expect, it } from "vitest";
import type { PosterContent, ModuleAssistUi } from "../../../../contract/index";
import { defaultDesignBaseContent, textFromStr } from "../../../../lib/module-body/design";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { decodeRaw } from "./raw-data";

const ASSIST: ModuleAssistUi = { text: "Go", audio: null, always_show: false };
const CONTENT: PosterContent = {
  editor_state: { step: "Two", steps_completed: ["One"] },
  base: { ...defaultDesignBaseContent("Chalkboard"), instructions: ASSIST, feedback: ASSIST },
  mode: "Map",
  audio: { id: "00000000-0000-4000-8000-0000000000a1", lib: "User" },
  play_settings: { next: "AfterAudio" },
};

it("reads what an editor sends", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: { ...CONTENT, audio: undefined } })).toEqual({ ok: true, value: { content: { ...CONTENT, audio: null } } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
});

it.each([["mode"], ["base"], ["editor_state"], ["play_settings"]])("refuses content without %s", (key) => {
  expect(decodeRaw({ content: { ...CONTENT, [key]: undefined } }).ok).toBe(false);
});

it("refuses an unknown choice of what comes next", () => {
  expect(decodeRaw({ content: { ...CONTENT, play_settings: { next: "Auto" } } }).ok).toBe(false);
});

it.each(rawDataRows("poster").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});

it("reads the links and sounds of a menu, and refuses one that goes nowhere", () => {
  const menu = (link: unknown) => ({ ...CONTENT, base: { ...CONTENT.base, stickers: [{ Text: { ...textFromStr("Go"), link, audio: { id: "00000000-0000-4000-8000-0000000000a2", lib: "User" } } }] }, play_settings: { ...CONTENT.play_settings, after_link: "CarryOn" } });
  const content = menu({ Module: "00000000-0000-4000-8000-0000000000b1" });
  expect(decodeRaw({ content })).toEqual({ ok: true, value: { content } });
  expect(decodeRaw({ content: menu("Finish") }).ok).toBe(true);
  expect(decodeRaw({ content: menu("Away") }).ok).toBe(false);
});
