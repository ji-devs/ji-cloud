import { expect, it } from "vitest";
import type { FindAnswerContent, ModuleAssistUi } from "../../../../contract/index";
import { identityTransform } from "../../../../lib/module-body/body";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { AUDIO, defaultContent, ellipse, question } from "./base/testing";
import { decodeRaw } from "./raw-data";

const ASSIST: ModuleAssistUi = { text: "Go", audio: null, always_show: false };
const DEFAULT = defaultContent("Map");
const CONTENT: FindAnswerContent = {
  ...DEFAULT,
  base: { ...DEFAULT.base, instructions: ASSIST, feedback: ASSIST },
  questions: [question({ title: "One", question_text: "Where?", question_audio: AUDIO, incorrect_audio: AUDIO, traces: [ellipse({ audio: AUDIO, text: "Cat" }), ellipse({ kind: "Wrong" })] }), question()],
  play_settings: { ordering: "Randomize", n_attempts: 2, time_limit: null },
};

it("reads what an editor sends", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
});

it.each(["base", "editor_state", "mode", "questions", "question_field", "play_settings"])("refuses content without %s", (key) => {
  expect(decodeRaw({ content: { ...CONTENT, [key]: undefined } }).ok).toBe(false);
});

it.each([{ Text: 3 }, { Dynamic: identityTransform() }, { Dynamic: null }])("reads the field %o", (question_field) => {
  const sent = { ...CONTENT, question_field };
  expect(decodeRaw({ content: sent })).toEqual({ ok: true, value: { content: sent } });
});

it.each([{ question_field: { Text: null } }, { question_field: { Banner: null } }, { questions: [{ ...question(), title: null }] }, { play_settings: { ordering: "Shuffled", n_attempts: null, time_limit: null } }])(
  "refuses %o",
  (change) => {
    expect(decodeRaw({ content: { ...CONTENT, ...change } }).ok).toBe(false);
  },
);

it.each(rawDataRows("find-answer").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});
