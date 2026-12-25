import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { component, get, mount, unmountAll } from "../overlay/testing";
import { AiCreatorHomeButton } from "./ai-creator-home-button";

const mock = vi.hoisted(() => ({ target: "local", user: false, ask: vi.fn(), can: vi.fn(), dialog: vi.fn(), redirect: vi.fn() }));
vi.mock("../../lib/env", async (original) => ({
  ...(await original<object>()),
  get REMOTE_TARGET() {
    return mock.target;
  },
}));
vi.mock("../../lib/api", () => ({ api: { withAuthStatus: mock.ask } }));
vi.mock("../../lib/auth", () => ({ isUserSet: () => mock.user, getUser: () => (mock.user ? { total_jig_count: 7 } : null) }));
vi.mock("../../lib/paywall", () => ({ canCreateJig: mock.can }));
vi.mock("../paywall-dialog/paywall-dialog", () => ({ dialogLimit: mock.dialog }));
vi.mock("../../lib/routes", () => ({ redirect: mock.redirect }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mock.target = "local";
  mock.user = true;
});
afterEach(unmountAll);

async function shown(): Promise<boolean> {
  const { aiCreatorAvailable } = await import("./ai-creator");
  const available = aiCreatorAvailable();
  expect(aiCreatorAvailable()).toBe(available);
  await new Promise((resolve) => setTimeout(resolve));
  return available.get();
}

it.each([
  [200, true],
  [500, false],
  [401, false],
  [0, false],
  [404, false],
  [501, false],
])("asks the API once for a signed-in user: status %d", async (status, visible) => {
  mock.ask.mockResolvedValue({ result: { ok: status === 200 }, status });
  expect(await shown()).toBe(visible);
  expect(mock.ask.mock.calls).toEqual([["ai_creator.Suggestions", {}]]);
});

it("is hidden until the API has answered", async () => {
  mock.ask.mockReturnValue(new Promise(() => undefined));
  expect(await shown()).toBe(false);
});

it("asks nothing signed out, where it shows, and on release, where it does not", async () => {
  mock.user = false;
  expect(await shown()).toBe(true);
  vi.resetModules();
  mock.target = "release";
  expect(await shown()).toBe(false);
  expect(mock.ask).not.toHaveBeenCalled();
});

it("opens within the plan's limit and says so above it", async () => {
  const { openAiCreator } = await import("./ai-creator");
  mock.can.mockReturnValueOnce(true).mockReturnValueOnce(false);
  openAiCreator();
  expect(mock.can).toHaveBeenLastCalledWith(7);
  expect(mock.redirect.mock.calls).toEqual([[{ Asset: { AiCreator: "Landing" } }]]);
  expect(mock.dialog).not.toHaveBeenCalled();
  openAiCreator();
  expect(mock.redirect).toHaveBeenCalledTimes(1);
  expect(mock.dialog.mock.calls).toEqual([["Wanting to create more than 3 JIGs? Upgrade to Pro to create unlimited JIGs."]]);
});

it("the button opens it", () => {
  const open = vi.fn();
  mount(() => <AiCreatorHomeButton onOpen={open} />);
  expect(component("AiCreatorHomeButton").textContent.trim()).toBe("AI Creator NEWDescribe what you need and get a ready-to-edit JIG in seconds");
  get("button", HTMLButtonElement).click();
  flush();
  expect(open).toHaveBeenCalledTimes(1);
});
