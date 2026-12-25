import { expect, it, vi } from "vitest";
import mixpanel from "mixpanel-browser";
import { init as initAnalytics, setAnalyticsProvider } from "./analytics";
import { init } from "./init";
import { getJigPass } from "./jig-pass";
import { init as initUser } from "./user";

vi.mock("./analytics", () => ({ init: vi.fn(), setAnalyticsProvider: vi.fn() }));
vi.mock("./user", () => ({ init: vi.fn() }));

it("starts analytics first, then waits for the user", async () => {
  let answered: () => void = () => undefined;
  vi.mocked(initUser).mockReturnValue(new Promise((resolve) => (answered = resolve)));
  const ready = vi.fn();
  const done = init().then(ready);
  expect(vi.mocked(initAnalytics).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(initUser).mock.invocationCallOrder[0] ?? 0);
  await Promise.resolve();
  expect(ready).not.toHaveBeenCalled();
  answered();
  await done;
  expect(ready).toHaveBeenCalledTimes(1);
});

it("shows a spinner while the user is slow to come, and takes it away also after a failure", async () => {
  vi.useFakeTimers();
  let refuse: (error: Error) => void = () => undefined;
  vi.mocked(initUser).mockReturnValue(new Promise((_resolve, reject) => (refuse = reject)));
  const done = init().then(undefined, () => undefined);
  expect(document.getElementById("init-waiting")).toBeNull();
  vi.advanceTimersByTime(1000);
  expect(document.getElementById("init-waiting")).not.toBeNull();
  refuse(new Error("x"));
  await done;
  expect(document.getElementById("init-waiting")).toBeNull();
  vi.useRealTimers();
});

it("gives analytics the Mixpanel library before it starts", async () => {
  vi.mocked(setAnalyticsProvider).mockClear();
  vi.mocked(initAnalytics).mockClear();
  vi.mocked(initUser).mockResolvedValue(undefined);
  await init();
  expect(vi.mocked(setAnalyticsProvider).mock.calls).toEqual([[mixpanel]]);
  expect(vi.mocked(setAnalyticsProvider).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(initAnalytics).mock.invocationCallOrder[0] ?? 0);
});

it("measures no visit of the KidZone", async () => {
  vi.mocked(initAnalytics).mockClear();
  vi.mocked(initUser).mockResolvedValue(undefined);
  window.history.replaceState(null, "", "/kids/123456");
  await init();
  expect(initAnalytics).not.toHaveBeenCalled();
  window.history.replaceState(null, "", "/community/kids");
  await init();
  expect(initAnalytics).toHaveBeenCalledTimes(1);
});

it("takes the pass out of the address before anything else, and measures no visit with one", async () => {
  vi.mocked(initAnalytics).mockClear();
  window.history.replaceState(null, "", "/asset/play/jig/x?is_student=true#pass=P1");
  let seen = "";
  vi.mocked(initUser).mockImplementation(() => {
    seen = window.location.href;
    return Promise.resolve();
  });
  await init();
  expect(seen).toMatch(/\/asset\/play\/jig\/x\?is_student=true$/);
  expect(getJigPass()).toBe("P1");
  expect(initAnalytics).not.toHaveBeenCalled();
});

it("sets a dir on an element of the page's own document before anything waits: Chromium needs it for dir=auto", () => {
  const create = vi.spyOn(document, "createElement");
  void init();
  const spans = create.mock.results.map(({ value }) => value as unknown).filter((element) => element instanceof HTMLSpanElement);
  expect(spans.map((span) => span.dir)).toEqual(["auto"]);
  create.mockRestore();
});
