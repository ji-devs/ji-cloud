import { readFileSync } from "node:fs";
import path from "node:path";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../lib/mutable";
import { ANIMATION_COUNT, ANIMATION_DURATION, JigPlayPointsIndicator } from "./jig-play-points-indicator";
import { ANIMATION_DURATION as BUZZ_DURATION } from "./jig-play-timer-indicator";
import { component, find, mount } from "./testing";
import { TimeIndicator } from "./time-indicator";
import { BUZZ_AT_SECONDS, startTimer } from "./timer";

let dispose: (() => void) | undefined;
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.useRealTimers();
});
const css = (name: string): string => readFileSync(path.join(import.meta.dirname, `${name}.module.css`), "utf8");
const tick = (ms: number): void => {
  vi.advanceTimersByTime(ms);
  flush();
};

it("shows the time and buzzes for 500 ms at 10 seconds", () => {
  expect([BUZZ_DURATION, BUZZ_AT_SECONDS]).toEqual([500, 10]);
  const timer = startTimer(11, vi.fn());
  const page = mount(() => <TimeIndicator timer={timer} />);
  dispose = page.dispose;
  const host = find(page.container, component("JigPlayTimerIndicator"));
  expect(host.textContent).toBe("0:11");
  expect(host.hasAttribute("data-buzz")).toBe(false);
  tick(1000);
  expect(host.textContent).toBe("0:10");
  expect(host.hasAttribute("data-buzz")).toBe(true);
  tick(499);
  expect(host.hasAttribute("data-buzz")).toBe(true);
  tick(1);
  expect(host.hasAttribute("data-buzz")).toBe(false);
  tick(500);
  expect(host.textContent).toBe("0:09");
  expect(host.hasAttribute("data-buzz")).toBe(false);
});

it("buzzes at once when it starts at 10 seconds", () => {
  const page = mount(() => <TimeIndicator timer={startTimer(10, vi.fn())} />);
  dispose = page.dispose;
  flush();
  const host = find(page.container, component("JigPlayTimerIndicator"));
  expect([host.textContent, host.hasAttribute("data-buzz")]).toEqual(["0:10", true]);
});

it("pops for 400 ms when the points change, not at 0 or for the same points", () => {
  expect(ANIMATION_DURATION * ANIMATION_COUNT).toBe(400);
  const points = createMutable(0);
  const page = mount(() => <JigPlayPointsIndicator value={points.signal()} />);
  dispose = page.dispose;
  const host = find(page.container, component("JigPlayPointsIndicator"));
  const isPopping = (): boolean => host.hasAttribute("data-pop");
  expect(isPopping()).toBe(false);
  points.set(200);
  flush();
  flush();
  expect([host.textContent, isPopping()]).toEqual(["200", true]);
  tick(399);
  expect(isPopping()).toBe(true);
  tick(1);
  expect(isPopping()).toBe(false);
  points.set(200);
  flush();
  flush();
  expect(isPopping()).toBe(false);
});

it("pops when it is made with points on it", () => {
  const page = mount(() => <JigPlayPointsIndicator value={100} />);
  dispose = page.dispose;
  flush();
  expect(find(page.container, component("JigPlayPointsIndicator")).hasAttribute("data-pop")).toBe(true);
});

it("animates in the CSS as long as in the code", () => {
  expect(css("jig-play-timer-indicator")).toContain(`animation-duration: ${BUZZ_DURATION}ms`);
  expect(css("jig-play-points-indicator")).toContain(`animation-duration: ${ANIMATION_DURATION}ms`);
  expect(css("jig-play-points-indicator")).toContain(`animation-iteration-count: ${ANIMATION_COUNT}`);
});
