import { expect, it } from "vitest";
import type { ModuleAssistUi, ResourceCoverContent } from "../../../../contract/index";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { resourceCoverPlay } from "./index";

const { decodeRaw } = resourceCoverPlay;
const ASSIST: ModuleAssistUi = { text: "Go", audio: null, always_show: false };
const CONTENT: ResourceCoverContent = {
  editor_state: { step: "Two", steps_completed: ["One"] },
  base: { ...defaultDesignBaseContent("Chalkboard"), instructions: ASSIST, feedback: ASSIST },
};

it("reads what an editor sends", () => {
  expect(decodeRaw({ content: CONTENT })).toEqual({ ok: true, value: { content: CONTENT } });
  expect(decodeRaw({ content: undefined })).toEqual({ ok: true, value: { content: null } });
});

it.each([["base"], ["editor_state"]])("refuses content without %s", (key) => {
  expect(decodeRaw({ content: { ...CONTENT, [key]: undefined } }).ok).toBe(false);
});

it("refuses the settings step of a cover, which this kind does not have", () => {
  expect(decodeRaw({ content: { ...CONTENT, editor_state: { step: "Four", steps_completed: [] } } }).ok).toBe(false);
});

it.each(rawDataRows("resource-cover").map((row) => [row.variant, row] as const))("the recorded message [%s] is answered as recorded", (_variant, { message, accepted }) => {
  expect(receives(decodeRaw, message)).toBe(accepted);
});
