import { expect, it } from "vitest";
import type { WordPuzzlesContent } from "../../../../contract/index";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { sampleContent } from "../common/debug";
import { decodeRaw } from "./raw-data";

const SAMPLE = sampleContent("Crossword", "Hebrew");
const ASSIST = { text: "Go", audio: null, always_show: false };
const CONTENT: WordPuzzlesContent = { ...SAMPLE, base: { ...SAMPLE.base, instructions: ASSIST, feedback: ASSIST } };

it("reads what an editor sends", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
});

it.each(["base", "editor_state", "mode", "topic", "words", "play_settings"])("refuses content without %s", (key) => {
  expect(decodeRaw({ content: { ...CONTENT, [key]: undefined } }).ok).toBe(false);
});

it.each([{ timer: "Backwards" }, { timer: { CountDown: {} } }, { word_list_shows: "Sounds" }, { hints: 1 }])("refuses the play settings %o", (change) => {
  expect(decodeRaw({ content: { ...CONTENT, play_settings: { ...CONTENT.play_settings, ...change } } }).ok).toBe(false);
});

it.each(rawDataRows("word-puzzles").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});
