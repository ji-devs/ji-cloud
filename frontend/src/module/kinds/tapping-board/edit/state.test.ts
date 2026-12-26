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
  history.replaceState(null, "", `/module/tapping-board/edit/jig/${NIL}/${NIL}`);
  const requests = fakeApi();
  const { createState } = await import("./state");
  const state = createState({ jigId: NIL }, NIL);
  await settle();
  const phase = state.phase.get();
  if (phase.kind !== "Base") throw new Error(`the phase is ${phase.kind}`);
  return { createState, requests, base: phase.appBase.base, step: phase.appBase.step };
}

it("makes the module of the nil id itself, opens it on the third step and saves nothing", async () => {
  const { requests, base, step } = await openFixture();
  const { getTrace } = await import("../../../systems/traces/edit/state");
  expect([step.get(), base.themeId.get(), base.traces.drawKind]).toEqual(["Three", "Chalkboard", "Regular"]);
  expect([getTrace(base.traces, 0)?.text, getTrace(base.traces, 0)?.audio]).toEqual(["hello world", { id: "734314da-0b07-11ec-95f0-2b4855fa3cb8", lib: "User" }]);
  const { setHint } = await import("./base/sidebar/step-4/play-settings/actions");
  setHint(base, "Highlight");
  await settle();
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("starts again for another module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).not.toThrow();
});

it("leaves every other module alone", async () => {
  const debug = await import("./debug");
  debug.init({ jigId: OTHER });
  expect(Object.values(debug.settings()).filter((value) => value !== undefined)).toEqual([false, false]);
});
