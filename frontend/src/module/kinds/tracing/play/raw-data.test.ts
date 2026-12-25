import { expect, it } from "vitest";
import type { TracingContent } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { tracingBody } from "../body";
import { sampleItems } from "../sample-items";
import { decodeRaw } from "./raw-data";

const DEFAULT = unwrapJi(tracingBody.newWithModeAndTheme(null, "Chalkboard").content);
const ASSIST = { text: null, audio: null, always_show: false };
const JIG = "00000000-0000-4000-8000-0000000000a0";
const CONTENT: TracingContent = {
  ...DEFAULT,
  base: { ...DEFAULT.base, instructions: ASSIST, feedback: ASSIST },
  items: sampleItems(),
};
const decoded = (content: object) => decodeRaw({ content: { ...CONTENT, ...content } });

it("reads what an editor sends, with every variant", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
  for (const content of [
    { source: { SharedAlphabet: { id: JIG, case: "Lower" } } },
    { source: "Upload" },
    { selection: { Range: { from: "A", to: "C" } } },
    { selection: "Pick" },
    { play_settings: { ...CONTENT.play_settings, attempts: { Limited: 3 } } },
    { items: [{ ...sampleItems()[0], guide: { Outline: "M0 0" }, audio: { id: JIG, lib: "User" } }] },
  ]) expect(decoded(content)).toEqual({ ok: true, value: { content: { ...CONTENT, ...content } } });
});

it.each([
  ...["base", "editor_state", "source", "selection", "items", "play_settings"].map((key) => ({ [key]: undefined })),
  { source: { Upload: 1 } },
  { selection: "Two" },
  { play_settings: { ...CONTENT.play_settings, attempts: { Limited: 256 } } },
  { items: [{ ...sampleItems()[0], guide: { Text: "" } }] },
])("refuses content with %o", (content) => {
  expect(decoded(content).ok).toBe(false);
});

it.each(rawDataRows("tracing").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});
