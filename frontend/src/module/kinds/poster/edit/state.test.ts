import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeApi, settle } from "../../../shell/edit/testing";

vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

const NIL = "00000000-0000-0000-0000-000000000000";
const OTHER = "00000000-0000-4000-8000-0000000000a0";

beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => history.replaceState(null, "", "/"));

async function openFixture() {
  history.replaceState(null, "", `/module/poster/edit/jig/${NIL}/${NIL}`);
  const requests = fakeApi();
  const { createState } = await import("./state");
  const state = createState({ jigId: NIL }, NIL);
  await settle();
  const phase = state.phase.get();
  if (phase.kind !== "Base") throw new Error(`the phase is ${phase.kind}`);
  return { createState, requests, base: phase.appBase.base, step: phase.appBase.step };
}

it("makes the module of the nil id itself, opens it on the first step and saves nothing", async () => {
  const { requests, base, step } = await openFixture();
  expect([step.get(), base.themeId.get(), base.stickers.list.get().map(({ kind }) => kind), base.audio.get(), base.playSettings.next.get()]).toEqual(["One", "Chalkboard", ["Text"], null, "ClickNext"]);
  base.setTheme("Jigzi");
  await settle();
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("starts again for another module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).not.toThrow();
});

it("leaves every other module alone, asks for a mode first and prints its design", async () => {
  const debug = await import("./debug");
  debug.init({ jigId: OTHER });
  expect(debug.settings()).toEqual({ data: undefined, step: undefined, skipSave: false, skipLoadJig: false, contentTab: undefined });
  const { posterEditStrategy } = await import("./state");
  expect([posterEditStrategy.prints, posterEditStrategy.body.requiresChooseMode({ content: null })]).toEqual(["design", true]);
});
