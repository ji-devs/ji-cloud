import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { rawDataRows, receives } from "../../../shell/play/raw-data-rows/testing";
import { flashcardsBody } from "../body";

const NIL = "00000000-0000-0000-0000-000000000000";
const MODULE = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it.each([{ jigId: NIL }, { resourceId: NIL }])("gives the nil asset %o the Lettering pairs side by side, without a JIG", async (assetId) => {
  const { init } = await import("../../../groups/cards/play/config");
  init();
  const { flashcardsPlay } = await import("./index");
  const options = flashcardsPlay.createOpts?.(assetId, MODULE);
  expect(options).toMatchObject({ moduleId: MODULE, skipLoadJig: true });
  const content = options?.forceRaw?.content;
  expect(content?.player_settings).toEqual({ display_mode: "Double", view_pairs: null, swap: false });
  expect([content?.base.mode, content?.base.theme, content?.base.instructions.text, content?.base.pairs.length]).toEqual(["Lettering", "Chalkboard", "Hello world!", 3]);
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { flashcardsPlay } = await import("./index");
  expect(flashcardsPlay.createOpts?.({ jigId: MODULE }, MODULE)).toEqual({ assetId: { jigId: MODULE }, moduleId: MODULE, forceRaw: undefined, skipLoadJig: false });
  expect(() => flashcardsPlay.createOpts?.({ jigId: MODULE }, MODULE)).toThrow();
});

const message = (settings: Record<string, unknown>) => {
  const base = flashcardsBody.newWithModeAndTheme("Riddles", "Chalkboard").content?.base;
  const assist = { text: undefined, audio: undefined, always_show: false };
  return { content: { player_settings: settings, base: { ...base, instructions: assist, feedback: assist, background: undefined, question_ids: [] } } };
};

it("reads the data of the editor's preview", async () => {
  const { flashcardsPlay } = await import("./index");
  const read = flashcardsPlay.decodeRaw(message({ display_mode: "Single", view_pairs: undefined, swap: true }));
  expect(read.ok ? read.value.content?.player_settings : read.error).toEqual({ display_mode: "Single", view_pairs: null, swap: true });
});

it.each([
  ["a number of pairs", { display_mode: "Double", view_pairs: 4_294_967_295, swap: false }, true],
  ["a number over 32 bits", { display_mode: "Double", view_pairs: 4_294_967_296, swap: false }, false],
  ["a negative number", { display_mode: "Double", view_pairs: -1, swap: false }, false],
  ["an unknown display", { display_mode: "double", view_pairs: 1, swap: false }, false],
  ["no swap", { display_mode: "Double", view_pairs: 1 }, false],
  ["a swap that is not a boolean", { display_mode: "Double", view_pairs: 1, swap: 1 }, false],
])("%s", async (_name, settings, accepted) => {
  const { flashcardsPlay } = await import("./index");
  expect(flashcardsPlay.decodeRaw(message(settings)).ok).toBe(accepted);
});

it.each(rawDataRows("flashcards").map((row) => [row.variant, row] as const))("answers the recorded message [%s] as the old player", async (_variant, row) => {
  const { flashcardsPlay } = await import("./index");
  expect(receives(flashcardsPlay.decodeRaw, row.message)).toBe(row.accepted);
});
