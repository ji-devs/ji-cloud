import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { matchingBody } from "../body";

const NIL = "00000000-0000-0000-0000-000000000000";
const MODULE = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("the nil asset has the fixture, no JIG and no play button; every other asset is left alone", async () => {
  const { init } = await import("../../../groups/cards/play/config");
  init();
  const nil = (await import("./index")).matchingPlay.createOpts?.({ jigId: NIL }, MODULE);
  expect(nil).toMatchObject({ moduleId: MODULE, skipLoadJig: true, skipPlay: true });
  expect(nil?.forceRaw?.content?.player_settings.n_rounds).toBe(8);
  vi.resetModules();
  const other = (await import("./index")).matchingPlay.createOpts?.({ jigId: MODULE }, MODULE);
  expect(other).toEqual({ assetId: { jigId: MODULE }, moduleId: MODULE, forceRaw: undefined, skipLoadJig: false, skipPlay: false });
});

it("reads the data of the editor's preview, and refuses a number of choices over a byte", async () => {
  const { matchingPlay } = await import("./index");
  const content = matchingBody.newWithModeAndTheme("Riddles", "Chalkboard").content;
  const assist = { text: undefined, audio: undefined, always_show: false };
  const message = (n_choices: number) => ({
    content: { player_settings: { n_choices, swap: true, n_rounds: 5, time_limit: undefined }, base: { ...content?.base, instructions: assist, feedback: assist, background: undefined, question_ids: [] } },
  });
  const read = matchingPlay.decodeRaw(message(255));
  expect(read.ok ? read.value.content?.player_settings : read.error).toEqual({ n_choices: 255, swap: true, n_rounds: 5, time_limit: null });
  expect(matchingPlay.decodeRaw(message(256)).ok).toBe(false);
});
