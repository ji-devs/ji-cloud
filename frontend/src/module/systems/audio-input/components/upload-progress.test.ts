import { expect, it } from "vitest";
import { createUploadProgress, UPLOAD_PROGRESS_INTERVAL_MS } from "./upload-progress";

it("steps every 50 ms and slows down at 40, 60, 80 and 95", () => {
  expect(UPLOAD_PROGRESS_INTERVAL_MS).toBe(50);
  const next = createUploadProgress();
  const steps = Array.from({ length: 700 }, () => next());
  // 0.8 a step up to 40, then 0.5, 0.3, 0.1 and 0.01.
  const firstAt = (percent: number): number => steps.findIndex((value) => value >= percent) + 1;
  expect(steps.slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
  expect([firstAt(20), firstAt(41), firstAt(61), firstAt(81), firstAt(95)]).toEqual([25, 52, 93, 166, 306]);
  expect(steps.at(-1)).toBeLessThan(100);
});
