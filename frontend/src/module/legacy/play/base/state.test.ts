import { expect, it, vi } from "vitest";
import { MAX_WORKERS } from "../config";
import { allowStageClick, clickStage, jump } from "./actions";
import { activityMediaUrl, createBase, createWorkerPool, designMediaUrl, insertStageClickListener, slideIdOf } from "./state";
import { argsWith, baseWith, listenToMessages, slideWith, startPlay } from "./testing";

const noWorker = (): Worker => {
  throw new Error("no worker here");
};

it("loads the slide of the saved ids, and tells the shell when it is here", async () => {
  const request = vi.fn((_url: string) => Promise.resolve(new Response(JSON.stringify(slideWith()))));
  vi.stubGlobal("fetch", request);
  const args = argsWith({ game_id: "kl", slide_id: "/a/b/" });
  const base = await createBase(args, noWorker);
  expect(request.mock.calls).toEqual([[expect.stringMatching(/\/transcode\/games\/kl\/json\/slides\/a-b\.json$/)]]);
  expect(args.playPhase.get()).toBe("Init");
  expect(designMediaUrl(base, "x.png")).toMatch(/\/kl\/media\/slides\/a-b\/x\.png$/);
  expect(activityMediaUrl(base, "x.mp3")).toMatch(/\/kl\/media\/slides\/a-b\/activity\/x\.mp3$/);
});

it.each(["{}", "not found"])("the slide %s is a crash", async (body) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", () => Promise.resolve(new Response(body)));
  await expect(createBase(argsWith(), noWorker)).rejects.toThrow();
});

it.each([
  ["s1", "s1"],
  ["/s1/", "s1"],
  ["a/b//c", "a-b--c"],
])("the slide id %s is the folder %s", (slide_id, folder) => {
  expect(slideIdOf({ game_id: "g", slide_id })).toBe(folder);
});

it("makes nine workers and then gives them in turn, the first one twice", () => {
  const made: object[] = [];
  const pool = createWorkerPool(() => {
    const worker = Object.assign(new EventTarget(), { postMessage: vi.fn(), terminate: vi.fn(), onmessage: null, onmessageerror: null, onerror: null });
    made.push(worker);
    return worker;
  });
  const order = Array.from({ length: 9 + 12 }, () => made.indexOf(pool.get()));
  expect(made).toHaveLength(MAX_WORKERS + 1);
  expect(order.slice(9)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 1]);
});

it("a click goes to the listener added last, until one stops it, and to none before clicks are allowed", () => {
  const base = baseWith(slideWith());
  const asked: string[] = [];
  insertStageClickListener(base, () => {
    asked.push("first");
    return "KeepGoing";
  });
  insertStageClickListener(base, ({ x }) => {
    asked.push("second");
    return x > 5 ? "Stop" : "KeepGoing";
  });
  clickStage(base, { x: 0, y: 0 });
  expect(asked).toEqual([]);
  allowStageClick(base);
  clickStage(base, { x: 0, y: 0 });
  clickStage(base, { x: 9, y: 0 });
  expect(asked).toEqual(["second", "first", "second"]);
});

it("only the first way out is taken", () => {
  const messages = listenToMessages();
  const base = baseWith(slideWith());
  jump(base, 4);
  jump(base, undefined);
  expect(messages).toEqual([{ JumpToIndex: 4 }]);
  jump(baseWith(slideWith()), undefined);
  expect(messages).toEqual([{ JumpToIndex: 4 }, "Next"]);
});

it("the start runs every listener in the order they were added", () => {
  const base = baseWith(slideWith());
  const ran: number[] = [];
  base.startListeners.push(() => ran.push(1), () => ran.push(2));
  startPlay(base);
  expect(ran).toEqual([1, 2]);
});
