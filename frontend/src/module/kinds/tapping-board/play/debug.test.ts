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

it.each([{ jigId: NIL }, { resourceId: NIL }, { playlistId: NIL }, { courseId: NIL }])("gives the nil asset %o its fixture, which needs no JIG", async (assetId) => {
  const { init, settings } = await import("./debug");
  init(assetId);
  const { data, skipLoadJig } = settings();
  expect(skipLoadJig).toBe(true);
  expect(data?.content).toMatchObject({ mode: "Words", base: { theme: "Chalkboard", instructions: { text: "Heya World!" } }, play_settings: { hint: "None", next: "SelectAll" } });
  expect(data?.content?.traces.map(({ shape, transform, text }) => [shape, transform.translation.slice(0, 2), text])).toEqual([
    [{ Ellipse: [0.2, 0.1] }, [0.3, 0.4], "hello world!"],
    [{ Ellipse: [0.1, 0.1] }, [0.1, 0.1], "hello world!"],
  ]);
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { init, settings } = await import("./debug");
  expect(() => settings()).toThrow();
  init({ jigId: JIG });
  expect(settings()).toEqual({ skipLoadJig: false });
  expect(() => init({ jigId: NIL })).toThrow();
  expect(settings()).toEqual({ skipLoadJig: false });
});

it("the player takes the module's own data for every other asset, and always has the play button", async () => {
  const { tappingBoardPlay } = await import("./index");
  const opts = tappingBoardPlay.createOpts?.({ jigId: JIG }, NIL);
  expect(opts).toMatchObject({ forceRaw: undefined, skipLoadJig: false });
  expect(opts).not.toHaveProperty("skipPlay");
});

it("the player is a crash when a sticker cannot be shown", async () => {
  const { tappingBoardPlay } = await import("./index");
  const check = (stickers: unknown[]) => () => tappingBoardPlay.checkRender?.({ stickers } as never);
  expect(check([{ Text: {} }])).not.toThrow();
  expect(check([{ Text: {} }, { Embed: { host: { Edpuzzle: { url: "x" } } } }])).toThrow();
});
