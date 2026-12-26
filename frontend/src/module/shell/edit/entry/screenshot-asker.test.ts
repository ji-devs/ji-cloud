import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createScreenshotAsker } from "./screenshot-asker";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("asks once, when the author pauses", () => {
  const request = vi.fn();
  const { ask } = createScreenshotAsker(request);
  for (let letter = 0; letter < 5; letter += 1) {
    ask();
    vi.advanceTimersByTime(1_000);
  }
  expect(request).not.toHaveBeenCalled();
  vi.advanceTimersByTime(3_000);
  window.dispatchEvent(new Event("pagehide"));
  expect(request).toHaveBeenCalledTimes(1);
});

it("asks at once when the author leaves the activity before that", () => {
  const request = vi.fn();
  createScreenshotAsker(request).ask();
  window.dispatchEvent(new Event("pagehide"));
  vi.advanceTimersByTime(10_000);
  expect(request).toHaveBeenCalledTimes(1);
});

it("asks at once when the page goes to the background", () => {
  const request = vi.fn();
  createScreenshotAsker(request).ask();
  document.dispatchEvent(new Event("visibilitychange"));
  expect(request).not.toHaveBeenCalled();
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  document.dispatchEvent(new Event("visibilitychange"));
  expect(request).toHaveBeenCalledTimes(1);
});
