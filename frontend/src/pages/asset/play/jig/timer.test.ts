import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startTimer, TICK_MS, timerText } from "./timer";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("starts at its length and counts down every 1000 ms", () => {
  expect(TICK_MS).toBe(1000);
  const timer = startTimer(30, vi.fn());
  expect(timer.time.get()).toBe(30);
  vi.advanceTimersByTime(999);
  expect(timer.time.get()).toBe(30);
  vi.advanceTimersByTime(1);
  expect(timer.time.get()).toBe(29);
});

it("reports its end once, at 0, and stays there", () => {
  const onDone = vi.fn();
  const timer = startTimer(1, onDone);
  vi.advanceTimersByTime(999);
  expect(onDone).not.toHaveBeenCalled();
  vi.advanceTimersByTime(5000);
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(timer.time.get()).toBe(0);
});

it("ends at once without any seconds", () => {
  const onDone = vi.fn();
  startTimer(0, onDone);
  vi.advanceTimersByTime(5000);
  expect(onDone).toHaveBeenCalledTimes(1);
});

it("does not count while it is paused", () => {
  const timer = startTimer(5, vi.fn());
  timer.paused = true;
  vi.advanceTimersByTime(3000);
  expect(timer.time.get()).toBe(5);
  timer.paused = false;
  vi.advanceTimersByTime(1000);
  expect(timer.time.get()).toBe(4);
});

it.each([[0, "0:00"], [9, "0:09"], [31, "0:31"], [60, "1:00"], [605, "10:05"]])("shows %i seconds as %s", (time, text) => {
  expect(timerText(time)).toBe(text);
});
