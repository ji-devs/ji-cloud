import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAnimation, easeInOutCubic } from "./animation";

let frames: FrameRequestCallback[] = [];
const frame = (time: number): void => {
  const now = frames;
  frames = [];
  for (const callback of now) callback(time);
  flush();
};
beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
});
afterEach(() => {
  frames = [];
});

it("moves from the first frame on, and stops at its end", () => {
  const seen: number[] = [];
  const animation = createAnimation(1000, (value) => seen.push(value));
  animation.animateTo(1);
  for (const time of [5000, 5250, 5500, 6400]) frame(time);
  expect(seen).toEqual([0.25, 0.5, 1]);
  expect(animation.get()).toBe(1);
  expect(frames).toHaveLength(0);
});

it("turns back from where it is, at the same speed", () => {
  const animation = createAnimation(1000);
  animation.animateTo(1);
  frame(0);
  frame(600);
  animation.animateTo(0);
  frame(700);
  frame(1000);
  expect(animation.get()).toBeCloseTo(0.3);
  frame(1300);
  expect(animation.get()).toBe(0);
});

it("does not start again for the target it has", () => {
  const animation = createAnimation(1000);
  animation.animateTo(0);
  expect(frames).toHaveLength(0);
  animation.animateTo(1);
  frame(0);
  frame(500);
  animation.animateTo(1);
  frame(750);
  expect(animation.get()).toBe(0.75);
});

it("a jump ends the way", () => {
  const animation = createAnimation(1000);
  animation.animateTo(1);
  frame(0);
  frame(400);
  animation.jumpTo(0);
  expect(animation.get()).toBe(0);
  expect(frames).toHaveLength(0);
});

it.each([
  [0, 0],
  [0.25, 0.0625],
  [0.5, 0.5],
  [0.75, 0.9375],
  [1, 1],
])("eases %d to %d", (progress, eased) => {
  expect(easeInOutCubic(progress)).toBeCloseTo(eased);
});
