import { beforeEach, expect, it, vi } from "vitest";

const NIL = "00000000-0000-0000-0000-000000000000";

// The debug settings are set once per page.
beforeEach(() => void vi.resetModules());

async function settingsAt(search: string, jigId = NIL) {
  window.history.replaceState(null, "", `/module/tracing/edit/jig/debug${search}`);
  const { init, settings } = await import("./debug");
  init({ jigId });
  return settings();
}

it.each([["", "One"], ["?step=2", "Two"], ["?step=3", "Three"], ["?step=4", "Four"], ["?step=5", "One"]])("the debug editor [%s] opens on step %s with its own items, and saves nothing", async (search, step) => {
  const settings = await settingsAt(search);
  expect(settings).toMatchObject({ step, skipSave: true, skipLoadJig: true });
  expect(settings.data?.content).toMatchObject({ base: { theme: "Chalkboard", stickers: [] }, selection: "Pick" });
  expect(settings.data?.content?.items.map(({ label }) => label)).toEqual(["A", "B", "C", "ל", "House"]);
});

it("another activity loads and saves its own", async () => {
  expect(await settingsAt("?step=2", "00000000-0000-4000-8000-0000000000b0")).toEqual({ data: undefined, step: undefined, skipSave: false, skipLoadJig: false });
});
