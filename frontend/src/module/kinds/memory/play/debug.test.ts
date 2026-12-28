import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { debugCardPairs, getDebugPairs } from "./debug";

const NIL = "00000000-0000-0000-0000-000000000000";
const MODULE = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it.each([{ jigId: NIL }, { resourceId: NIL }, { playlistId: NIL }, { courseId: NIL }])("gives the nil asset %o three Lettering pairs on Chalkboard, unshuffled and without a JIG", async (assetId) => {
  const { memoryPlay } = await import("./index");
  const { settings } = await import("./debug");
  expect(memoryPlay.createOpts?.(assetId, MODULE)).toMatchObject({ moduleId: MODULE, skipLoadJig: true });
  const { data, ...flags } = settings();
  expect(flags).toEqual({ skipLoadJig: true, noShuffle: true, ending: true });
  expect(data?.content?.base).toMatchObject({ mode: "Lettering", theme: "Chalkboard" });
  expect(data?.content?.base.pairs).toHaveLength(3);
  expect(data?.content?.player_settings).toEqual({ time_limit: null, pairs_to_display: null });
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { memoryPlay } = await import("./index");
  const { settings } = await import("./debug");
  expect(() => settings()).toThrow();
  expect(memoryPlay.createOpts?.({ jigId: MODULE }, MODULE)).toEqual({ assetId: { jigId: MODULE }, moduleId: MODULE, forceRaw: undefined, skipLoadJig: false });
  expect(() => memoryPlay.createOpts?.({ jigId: NIL }, MODULE)).toThrow();
  expect(settings().noShuffle).toBe(false);
});

it("has pairs for every mode", () => {
  expect(getDebugPairs("Duplicate", 2)).toEqual([["hello", "world"], ["hello", "world"]]);
  expect(getDebugPairs("Riddles", 2)).toEqual([["hello", "world"]]);
  const contents = (mode: "WordsAndImages" | "Images") => debugCardPairs(mode, 2).map((pair) => pair.map((card) => card.card_content));
  expect(contents("WordsAndImages")).toEqual([[{ Text: "hello" }, { Image: null }]]);
  expect(contents("Images")).toEqual([[{ Image: null }, { Image: null }]]);
});
