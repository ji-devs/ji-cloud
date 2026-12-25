import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const NIL = "00000000-0000-0000-0000-000000000000";
const MODULE = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(async () => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  (await import("../../../groups/cards/play/config")).init();
});

it("gives the nil asset the first two pairs twice, for eight rounds, without a JIG or a play button", async () => {
  const { matchingPlay } = await import("./index");
  const { settings } = await import("./debug");
  expect(matchingPlay.createOpts?.({ jigId: NIL }, MODULE)).toMatchObject({ moduleId: MODULE, skipLoadJig: true, skipPlay: true });
  const content = settings().data?.content;
  expect(content?.base).toMatchObject({ mode: "Translate", theme: "Chalkboard" });
  expect(content?.player_settings).toEqual({ n_choices: 3, swap: false, n_rounds: 8, time_limit: null });
  const right = content?.base.pairs.map(([, { card_content }]) => ("Text" in card_content ? card_content.Text : ""));
  expect(right).toEqual(["Sun", "Moon", "Sun", "Moon", "Star"]);
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { matchingPlay } = await import("./index");
  const { settings } = await import("./debug");
  expect(() => settings()).toThrow();
  expect(matchingPlay.createOpts?.({ jigId: MODULE }, MODULE)).toMatchObject({ skipLoadJig: false, skipPlay: false, forceRaw: undefined });
  expect(() => matchingPlay.createOpts?.({ jigId: NIL }, MODULE)).toThrow();
});
