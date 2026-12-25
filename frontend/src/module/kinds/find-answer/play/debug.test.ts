import { beforeAll, beforeEach, expect, it, vi } from "vitest";

const NIL = "00000000-0000-0000-0000-000000000000";
const JIG = "00000000-0000-4000-8000-0000000000b0";

// Loads the player outside the tests' time limit.
beforeAll(() => import("./index"), 60_000);
beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

it("gives the nil JIG its fixture, which has no question and needs no JIG", async () => {
  const { init, settings } = await import("./debug");
  init({ jigId: NIL });
  const { data, skipLoadJig } = settings();
  expect(skipLoadJig).toBe(true);
  expect(data?.content).toMatchObject({
    mode: "Family",
    base: { theme: "Chalkboard", instructions: { text: "Heya World!" } },
    questions: [],
    question_field: { Dynamic: null },
    play_settings: { ordering: "InOrder", n_attempts: 1, time_limit: null },
  });
  expect(data?.content?.base.stickers).toHaveLength(1);
});

it.each([{ jigId: JIG }, { resourceId: NIL }, { playlistId: NIL }, { courseId: NIL }])("leaves %o alone, and crashes on a second one in the same page", async (assetId) => {
  const { init, settings } = await import("./debug");
  expect(() => settings()).toThrow();
  init(assetId);
  expect(settings()).toEqual({ skipLoadJig: false });
  expect(() => init({ jigId: NIL })).toThrow();
  expect(settings()).toEqual({ skipLoadJig: false });
});

it("the player takes the module's own data for every other asset, and always has the play button", async () => {
  const { findAnswerPlay } = await import("./index");
  const opts = findAnswerPlay.createOpts?.({ jigId: JIG }, NIL);
  expect(opts).toMatchObject({ forceRaw: undefined, skipLoadJig: false });
  expect(opts).not.toHaveProperty("skipPlay");
});

it("the player is a crash when a sticker cannot be shown", async () => {
  const { findAnswerPlay } = await import("./index");
  const check = (stickers: unknown[]) => () => findAnswerPlay.checkRender?.({ stickers } as never);
  expect(check([{ Text: {} }])).not.toThrow();
  expect(check([{ Text: {} }, { Embed: { host: { Edpuzzle: { url: "x" } } } }])).toThrow();
});
