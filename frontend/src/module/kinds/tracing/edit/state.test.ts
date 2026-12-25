import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeApi, settle } from "../../../shell/edit/testing";
import { tracingBody } from "../body";

vi.mock(import("../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));
vi.mock("../../../../lib/audio/mixer");
vi.mock("../../../../lib/screenshot");

const NIL = "00000000-0000-0000-0000-000000000000";

beforeEach(() => {
  // The debug settings are set once per page.
  vi.resetModules();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  ["", "One"],
  ["?step=2", "Two"],
  ["?step=3", "Three"],
  ["?step=4", "Four"],
  ["?step=5", "One"],
])("makes the module of the nil id itself, with %s on step %s, and saves nothing", async (search, step) => {
  history.replaceState(null, "", `/module/tracing/edit/course/${NIL}/${NIL}${search}`);
  const requests = fakeApi();
  const answer = globalThis.fetch;
  // The tests' server knows no alphabets.
  vi.stubGlobal("fetch", (request: Request) => (request.url.includes("/v1/tracing-alphabet") ? Promise.resolve(new Response("{}", { status: 404 })) : answer(request)));
  const { createState } = await import("./state");
  const { setPassingScore } = await import("./base/actions");
  const state = createState({ courseId: NIL }, NIL);
  await settle();
  const phase = state.phase.get();
  if (phase.kind !== "Base") throw new Error(`the phase is ${phase.kind}`);
  const { base } = phase.appBase;
  expect([phase.appBase.step.get(), base.themeId.get(), base.selection.get(), base.items.get().map(({ label }) => label)]).toEqual([step, "Chalkboard", "Pick", ["A", "B", "C", "ל", "House"]]);
  setPassingScore(base, 40, true);
  await settle();
  expect(requests.filter(({ method }) => method !== "GET")).toEqual([]);
  expect(() => createState({ jigId: NIL }, NIL)).toThrow();
});

it("a new activity gets its content, and that is saved", async () => {
  const { createTestBase, stubApi } = await import("./base/testing");
  stubApi(() => undefined);
  const { saves, base } = createTestBase(null, "One");
  expect(saves).toMatchObject([{ items: [], selection: "One", base: { theme: "Jigzi" } }]);
  // All of it, not only what is named above.
  expect(saves).toEqual([tracingBody.newWithModeAndTheme(null, "Jigzi").content]);
  expect(base.themeId.get()).toBe("Jigzi");
});
