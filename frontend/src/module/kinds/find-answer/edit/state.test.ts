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
  history.replaceState(null, "", `/module/find-answer/edit/jig/${NIL}/${NIL}`);
  const requests = fakeApi();
  const { createState } = await import("./state");
  const state = createState({ jigId: NIL }, NIL);
  await settle();
  const phase = state.phase.get();
  if (phase.kind !== "Base") throw new Error(`the phase is ${phase.kind}`);
  return { createState, requests, base: phase.appBase.base, step: phase.appBase.step };
}

it("makes the module of the nil JIG itself, without questions, opens it on the third step and saves nothing", async () => {
  const { requests, base, step } = await openFixture();
  expect([step.get(), base.themeId.get(), base.questions.get(), base.questionField.get()]).toEqual(["Three", "Chalkboard", [], { Dynamic: null }]);
  const { setOrdering } = await import("./base/sidebar/step-4/play-settings/actions");
  setOrdering(base, "Randomize");
  await settle();
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("starts again for another module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).not.toThrow();
});

it.each([{ jigId: OTHER }, { resourceId: NIL }])("leaves the module of %o alone", async (assetId) => {
  const debug = await import("./debug");
  debug.init(assetId);
  expect(Object.values(debug.settings()).filter((value) => value !== undefined)).toEqual([false, false]);
});
