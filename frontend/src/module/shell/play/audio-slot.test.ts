import { expect, it } from "vitest";
import type { AudioHandle } from "../../../lib/audio";
import { createAudioSlot } from "./audio-slot";
import { MAX_POINTS_PER_ITEM } from "./scoring";

it("stops the sound before when the next one is set, once", () => {
  const log: string[] = [];
  const handle = (id: string): AudioHandle => ({ id, play: () => undefined, pause: () => undefined, drop: () => log.push(id) });
  const slot = createAudioSlot();
  slot.set(handle("a"));
  expect(log).toEqual([]);
  slot.set(handle("b"));
  expect(log).toEqual(["a"]);
  slot.set(undefined);
  slot.set(undefined);
  expect(log).toEqual(["a", "b"]);
});

it("scores two points per item", () => {
  expect(MAX_POINTS_PER_ITEM).toBe(2);
});
