import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cardQuizBody } from "../body";

const NIL = "00000000-0000-0000-0000-000000000000";
const MODULE = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it.each([{ jigId: NIL }, { resourceId: NIL }])("gives the nil asset %o three Translate pairs and eight rounds, without a JIG", async (assetId) => {
  const { init } = await import("../../../groups/cards/play/config");
  init();
  const { cardQuizPlay } = await import("./index");
  const options = cardQuizPlay.createOpts?.(assetId, MODULE);
  expect(options).toMatchObject({ moduleId: MODULE, skipLoadJig: true });
  expect(options?.forceRaw?.content?.player_settings).toEqual({ n_choices: 3, swap: false, n_rounds: 8, time_limit: null });
  const base = options?.forceRaw?.content?.base;
  expect([base?.mode, base?.theme]).toEqual(["Translate", "Chalkboard"]);
  expect(base?.pairs.map((pair) => pair[1].card_content)).toEqual([{ Text: "Sun" }, { Text: "Moon" }, { Text: "Star" }]);
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { cardQuizPlay } = await import("./index");
  expect(cardQuizPlay.createOpts?.({ jigId: MODULE }, MODULE)).toEqual({ assetId: { jigId: MODULE }, moduleId: MODULE, forceRaw: undefined, skipLoadJig: false });
  expect(() => cardQuizPlay.createOpts?.({ jigId: MODULE }, MODULE)).toThrow();
});

it("reads the data of the editor's preview, and refuses a number of choices over a byte", async () => {
  const { cardQuizPlay } = await import("./index");
  const content = cardQuizBody.newWithModeAndTheme("Riddles", "Chalkboard").content;
  const assist = { text: undefined, audio: undefined, always_show: false };
  const message = (n_choices: number) => ({
    content: { player_settings: { n_choices, swap: true, n_rounds: 5, time_limit: undefined }, base: { ...content?.base, instructions: assist, feedback: assist, background: undefined, question_ids: [] } },
  });
  const read = cardQuizPlay.decodeRaw(message(255));
  expect(read.ok ? read.value.content?.player_settings : read.error).toEqual({ n_choices: 255, swap: true, n_rounds: 5, time_limit: null });
  expect(cardQuizPlay.decodeRaw(message(256)).ok).toBe(false);
});
