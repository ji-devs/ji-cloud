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

it.each([{ jigId: NIL }, { resourceId: NIL }, { playlistId: NIL }, { courseId: NIL }])("gives the nil asset %o its fixture, which starts without a JIG and without the play button", async (assetId) => {
  const { init, settings } = await import("./debug");
  init(assetId);
  const { data, skipLoadJig, skipPlay } = settings();
  expect([skipLoadJig, skipPlay]).toEqual([true, true]);
  expect(data?.content).toMatchObject({ mode: "SettingTable", theme: "Chalkboard", play_settings: { hint: "Highlight", time_limit: null } });
  expect(data?.content?.items.map(({ kind }) => (kind === "Static" ? kind : "Interactive"))).toEqual(["Static", "Interactive"]);
  expect(data?.content?.target_areas).toHaveLength(3);
  expect(data?.content).not.toHaveProperty("item_targets");
});

it("leaves every other asset alone, and crashes on a second one in the same page", async () => {
  const { init, settings } = await import("./debug");
  expect(() => settings()).toThrow();
  init({ jigId: JIG });
  expect(settings()).toEqual({ skipLoadJig: false, skipPlay: false });
  expect(() => init({ jigId: NIL })).toThrow();
  expect(settings()).toEqual({ skipLoadJig: false, skipPlay: false });
});

it("the player takes the module's own data for every other asset", async () => {
  const { dragDropPlay } = await import("./index");
  expect(dragDropPlay.createOpts?.({ jigId: JIG }, NIL)).toMatchObject({ forceRaw: undefined, skipLoadJig: false, skipPlay: false });
});
