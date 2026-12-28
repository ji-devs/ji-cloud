import { flush } from "solid-js";
import { beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ target: "local", ask: vi.fn() }));
vi.mock("./env", async (original) => ({
  ...(await original<object>()),
  get REMOTE_TARGET() {
    return mock.target;
  },
}));
vi.mock("./api", () => ({ api: { withAuthStatus: mock.ask } }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mock.target = "local";
});

it("asks once, and hides what the API says", async () => {
  mock.ask.mockResolvedValue({ result: { ok: true, value: { modules: ["Memory"], features: ["aiImages"] } }, status: 200 });
  const visibility = await import("./visibility");
  expect([visibility.isVisibilityKnown(), visibility.isModuleVisible("Memory"), visibility.isFeatureVisible("aiImages")]).toEqual([false, true, true]);
  expect(await visibility.askFeatureVisible("aiImages")).toBe(false);
  flush();
  expect([visibility.isVisibilityKnown(), visibility.isModuleVisible("Memory"), visibility.isModuleVisible("Poster")]).toEqual([true, false, true]);
  expect(visibility.isFeatureVisible("classMate")).toBe(true);
  expect(mock.ask.mock.calls).toEqual([["visibility.GetHidden", {}]]);
});

it.each([
  ["release", false],
  ["sandbox", true],
])("keeps the defaults of %s where the API can't say", async (target, isReleased) => {
  mock.target = target;
  mock.ask.mockResolvedValue({ result: { ok: false, error: { kind: "Connection" } }, status: 404 });
  const { askFeatureVisible, isModuleVisible, isVisibilityKnown } = await import("./visibility");
  expect([await askFeatureVisible("aiCreator"), await askFeatureVisible("classMate"), await askFeatureVisible("aiImages")]).toEqual([isReleased, false, true]);
  flush();
  expect(isVisibilityKnown()).toBe(true);
  for (const kind of ["Tracing", "WordPuzzles", "AlefBetWheel", "ShoreshWheel", "HtmlPackage", "DigSite", "SayIt"] as const) expect(isModuleVisible(kind)).toBe(isReleased);
  expect(isModuleVisible("Memory")).toBe(true);
});
