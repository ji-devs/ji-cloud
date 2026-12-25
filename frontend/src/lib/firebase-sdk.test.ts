import { beforeEach, expect, it, vi } from "vitest";

// The whole library is a fake: no test contacts Firebase.
const fake = vi.hoisted(() => ({ calls: new Array<string>(), listeners: new Array<(snapshot: { data: () => unknown }) => void>(), configs: new Array<unknown>(), target: "local", failing: "" }));
const step = <T>(name: string, value: T): T => {
  fake.calls.push(name);
  if (fake.failing === name) throw new Error(name);
  return value;
};
vi.mock("firebase/app", () => ({
  initializeApp: (config: unknown) => {
    fake.configs.push(config);
    return step("app", { name: "app" });
  },
}));
vi.mock("firebase/analytics", () => ({ getAnalytics: () => step("analytics", {}) }));
vi.mock("firebase/firestore", () => ({
  getFirestore: () => step("firestore", { name: "db" }),
  doc: (_db: unknown, ...path: string[]) => path.join("/"),
  onSnapshot: (path: string, ...callbacks: ((snapshot: { data: () => unknown }) => void)[]) => {
    fake.listeners.push(...callbacks);
    return step(`listen ${path}`, () => step("unsubscribe", undefined));
  },
}));
vi.mock("./env", async (original) => ({
  ...(await original<typeof import("./env")>()),
  get REMOTE_TARGET() {
    return fake.target;
  },
}));

beforeEach(() => {
  vi.resetModules();
  Object.assign(fake, { calls: [], listeners: [], configs: [], target: "local", failing: "" });
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

/** The two files of one page. */
async function start() {
  const { useFirebaseScreenshots } = await import("./firebase-sdk");
  const { listenForScreenshotUpdates } = await import("./firebase");
  useFirebaseScreenshots();
  return (moduleId: string, onUpdate = vi.fn()) => listenForScreenshotUpdates({ jigId: "j" }, moduleId, onUpdate);
}

it("starts with the first listener, once, with the analytics, and listens to each module's document", async () => {
  const listen = await start();
  expect(fake.calls).toEqual([]);
  listen("m1");
  listen("m2");
  expect(fake.calls).toEqual(["app", "analytics", "firestore", "listen screenshot/j/modules/m1", "listen screenshot/j/modules/m2"]);
  expect(console.log).toHaveBeenCalledExactlyOnceWith("firebase initialized! target:", "sandbox");
});

it("tells the thumbnail of every stored document until it stops; the subscription stays open", async () => {
  const listen = await start();
  const onUpdate = vi.fn();
  const stop = listen("m", onUpdate);
  const [snapshot, ...others] = fake.listeners;
  expect(others).toEqual([]);
  snapshot?.({ data: () => undefined });
  expect(onUpdate).not.toHaveBeenCalled();
  snapshot?.({ data: () => ({}) });
  expect(onUpdate).toHaveBeenCalledTimes(1);
  stop();
  snapshot?.({ data: () => ({}) });
  expect(onUpdate).toHaveBeenCalledTimes(1);
  expect(fake.calls).not.toContain("unsubscribe");
});

it.each([
  ["local", 1],
  ["sandbox", 1],
  ["release", 0],
])("a %s build logs a stopped listener %i times", async (target, times) => {
  fake.target = target;
  const stop = (await start())("m");
  expect(console.info).not.toHaveBeenCalled();
  stop();
  expect(vi.mocked(console.info).mock.calls).toEqual(Array.from({ length: times }, () => ["listener dropped!"]));
});

it.each([
  ["local", "ji-cloud-developer-sandbox", undefined],
  ["sandbox", "ji-cloud-developer-sandbox", undefined],
  ["release", "ji-cloud", "G-4V46KRQZPB"],
])("a %s build uses the project %s", async (target, projectId, measurementId) => {
  fake.target = target;
  (await start())("m");
  expect(fake.configs).toHaveLength(1);
  // Without a measurement id the library asks Firebase for it.
  const { measurementId: sent, ...config } = fake.configs[0] as Record<string, string>;
  expect(sent).toBe(measurementId);
  expect(config).toMatchObject({ projectId, authDomain: `${projectId}.firebaseapp.com` });
});

it("tries a failed app again, and nothing after failed analytics", async () => {
  const listen = await start();
  fake.failing = "app";
  expect(() => listen("m")).toThrow("app");
  fake.failing = "analytics";
  expect(() => listen("m")).toThrow("analytics");
  fake.failing = "";
  expect(() => listen("m")).toThrow("Firestore did not start");
  expect(fake.calls).toEqual(["app", "app", "analytics"]);
});
