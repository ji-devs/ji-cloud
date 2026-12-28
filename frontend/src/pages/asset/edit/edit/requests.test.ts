import { expect, it } from "vitest";
import { createAsyncLoader } from "../../../../lib/async-loader";
import { settle } from "./testing";
import { createLatestSaver, createQueue } from "./requests";

it("runs one task after the other", async () => {
  const queue = createQueue(createAsyncLoader);
  const log: string[] = [];
  let finish = (): void => undefined;
  queue.load(async (run) => {
    log.push("first");
    await run(new Promise<void>((resolve) => (finish = resolve)));
    log.push("first done");
  });
  queue.load(() => {
    log.push("second");
    return Promise.resolve();
  });
  await settle();
  expect(log).toEqual(["first"]);
  expect(queue.isLoading()).toBe(true);
  finish();
  await settle();
  expect(log).toEqual(["first", "first done", "second"]);
  expect(queue.isLoading()).toBe(false);
});

it("never has two saves of one value under way, and ends with the newest", async () => {
  let value = 0;
  const saved: number[] = [];
  let finish = (): void => undefined;
  const save = createLatestSaver(createAsyncLoader(), async (run) => {
    saved.push(value);
    await run(new Promise<void>((resolve) => (finish = resolve)));
  });
  for (value = 1; value < 4; value++) {
    save();
    await settle();
  }
  expect(saved).toEqual([1]);
  finish();
  await settle();
  expect(saved).toEqual([1, 4]);
  finish();
  await settle();
  save();
  await settle();
  expect(saved).toEqual([1, 4, 4]);
  finish();
});
