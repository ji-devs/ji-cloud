import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../../../../lib/stage";
import { TRANISITION_DURATION } from "../../../config";
import { animationStateAt, easeInOutCubic, startCardAnimation } from "./animation";

let frames: FrameRequestCallback[] = [];
const frame = (time: number): void => {
  const now = frames;
  frames = [];
  for (const callback of now) callback(time);
};
beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  setResizeInfo({ ...EMPTY_RESIZE_INFO, scale: 0.5, x: 10, y: 20 });
});
afterEach(() => setResizeInfo(EMPTY_RESIZE_INFO));

it("eases in and out", () => {
  expect([0, 0.25, 0.5, 0.75, 1].map(easeInOutCubic)).toEqual([0, 0.0625, 0.5, 0.9375, 1]);
});

it("goes from the card's place to the pair's side of the sidebar", () => {
  expect(animationStateAt(0, [600, 400], "left")).toEqual({ x: 600, y: 400, scale: 1, finished: false });
  expect(animationStateAt(1, [600, 400], "left")).toEqual({ x: -5, y: -25, scale: 0.65, finished: true });
  expect(animationStateAt(1, [600, 400], "right")).toEqual({ x: 175, y: -5, scale: 0.65, finished: true });
});

it("takes 3000 ms from the first frame and then asks for no more frames", () => {
  expect(TRANISITION_DURATION).toBe(3000);
  const element = document.createElement("i");
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue(new DOMRect(110, 220, 1, 1));
  const { state } = startCardAnimation(element, "left");
  expect(state.get()).toMatchObject({ x: 200, y: 400, scale: 1 });
  frame(5000);
  expect(state.get()).toMatchObject({ x: 200, finished: false });
  frame(6500);
  expect(state.get().x).toBe(97.5);
  frame(7999);
  expect(state.get().finished).toBe(false);
  frame(8000);
  expect(state.get()).toEqual({ x: -5, y: -25, scale: 0.65, finished: true });
  expect(frames).toHaveLength(0);
});
