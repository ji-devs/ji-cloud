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

async function contentAt(search: string) {
  window.history.replaceState(null, "", `/module/tracing/play/jig/${NIL}/${NIL}${search}`);
  const { init, settings } = await import("./debug");
  init({ jigId: NIL });
  return settings().data?.content;
}

it("gives the nil JIG its fixture, which needs no request", async () => {
  const content = await contentAt("");
  expect(content).toMatchObject({ base: { theme: "Chalkboard", stickers: [] }, play_settings: { attempts: "Unlimited", passing_score: 70 } });
  expect(content?.items.map(({ label }) => label)).toEqual(["A", "B", "C", "ל", "House"]);
});

it.each([
  ["?items=2&attempts=3", 2, { Limited: 3 }],
  ["?items=0&attempts=0", 1, { Limited: 1 }],
  ["?items=x&attempts=256", 5, "Unlimited"],
] as const)("%s limits the items and the tries", async (search, items, attempts) => {
  const content = await contentAt(search);
  expect([content?.items.length, content?.play_settings.attempts]).toEqual([items, attempts]);
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { init, settings } = await import("./debug");
  expect(() => settings()).toThrow();
  init({ resourceId: NIL });
  expect(settings()).toEqual({ skipLoadJig: false });
  expect(() => init({ jigId: JIG })).toThrow();
});

it("the player takes the module's own data, and is a crash when a sticker cannot be shown", async () => {
  const { tracingPlay } = await import("./index");
  expect(tracingPlay.createOpts?.({ jigId: JIG }, NIL)).toMatchObject({ forceRaw: undefined, skipLoadJig: false });
  const check = (stickers: unknown[]) => () => tracingPlay.checkRender?.({ stickers } as never);
  expect(check([{ Text: {} }])).not.toThrow();
  expect(check([{ Embed: { host: { Edpuzzle: { url: "x" } } } }])).toThrow();
});
