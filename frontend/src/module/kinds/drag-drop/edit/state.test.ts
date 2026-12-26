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
  history.replaceState(null, "", `/module/drag-drop/edit/jig/${NIL}/${NIL}`);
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
  expect([step.get(), base.themeId.get(), base.targetAreas.get().length, base.traces.drawKind]).toEqual(["Three", "Chalkboard", 1, "Regular"]);
  const { itemToRaw } = await import("./base/state");
  expect(base.stickers.list.get().map((item) => itemToRaw(item).kind)).toEqual([
    "Static",
    { Interactive: { audio: null, target_transform: null } },
    { Interactive: { audio: null, target_transform: null } },
  ]);
  const { setDragItemSelected } = await import("./base/actions");
  setDragItemSelected(base, 0);
  await settle();
  expect(requests.filter((request) => request.method !== "GET")).toEqual([]);
});

it("starts again for another module in the same page", async () => {
  const { createState } = await openFixture();
  expect(() => createState({ jigId: NIL }, NIL)).not.toThrow();
});

it("leaves every other module alone, does not scroll its stage and offers no print", async () => {
  const debug = await import("./debug");
  debug.init({ jigId: OTHER });
  expect(debug.settings()).toEqual({ data: undefined, step: undefined, skipSave: false, skipLoadJig: false, drawKind: undefined, step4Tab: undefined });
  const { dragDropEditStrategy } = await import("./state");
  expect(dragDropEditStrategy.prints).toBeUndefined();
  expect(dragDropEditStrategy.rawFields).toEqual({ leftOut: { item_targets: "empty list" } });
});
