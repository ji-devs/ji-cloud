import { expect, it, vi } from "vitest";
import { createContinueNext } from "./continue-next";

it("handles nothing without a function, and answers what the function answers", () => {
  const continueNext = createContinueNext();
  expect(continueNext.run()).toBe(false);
  let handled = true;
  continueNext.set(() => handled);
  expect(continueNext.run()).toBe(true);
  handled = false;
  expect(continueNext.run()).toBe(false);
  continueNext.set(undefined);
  expect(continueNext.run()).toBe(false);
});

it("ends what a step holds once, when another function replaces the step's", () => {
  const continueNext = createContinueNext();
  const drop = vi.fn();
  continueNext.set(() => true, drop);
  continueNext.run();
  expect(drop).not.toHaveBeenCalled();
  continueNext.set(() => true);
  expect(drop).toHaveBeenCalledTimes(1);
  continueNext.set(undefined);
  expect(drop).toHaveBeenCalledTimes(1);
});
