import { expect, it } from "vitest";
import { createTestBase, textPair } from "../../../../../groups/cards/edit/testing";
import { createMemoryExtra } from "../state";
import { setDefaultPairs, setHasTimeLimit, setPairsToDisplay, setTimeLimit, showAll, showSome } from "./actions";

function setup(count: number, assessReview = false) {
  const pairs = Array.from({ length: count }, (_, at) => textPair(`l${at}`, `r${at}`));
  const test = createTestBase({ pairs, assessReview }, createMemoryExtra);
  return { ...test, settings: test.base.extra.settings, saved: () => test.saves.map((raw) => raw.content?.player_settings) };
}

it("saves the time limit only while it is on", () => {
  const { base, settings, saved } = setup(3);
  expect([settings.timeLimit.get(), settings.hasTimeLimit.get()]).toEqual([20, false]);
  setTimeLimit(base, 5);
  expect(saved()).toEqual([]);
  setHasTimeLimit(base, true);
  setTimeLimit(base, 6);
  setHasTimeLimit(base, false);
  expect(saved().map((value) => value?.time_limit)).toEqual([5, 6, null]);
});

it("keeps the number of pairs between two, the pairs there are and fourteen", () => {
  const few = setup(5);
  expect(setPairsToDisplay(few.base, 9)).toBe(false);
  expect(setPairsToDisplay(few.base, 0)).toBe(false);
  expect(setPairsToDisplay(few.base, 20)).toBe(false);
  expect(few.saved().map((value) => value?.pairs_to_display)).toEqual([5, 2, 5]);
  const many = setup(20);
  expect(setPairsToDisplay(many.base, 15)).toBe(true);
  expect(setPairsToDisplay(many.base, 14)).toBe(false);
  expect(many.saved().map((value) => value?.pairs_to_display)).toEqual([14, 14]);
});

it("switches between all pairs and a number", () => {
  const { base, settings, saved } = setup(5);
  setDefaultPairs(base);
  expect(settings.pairsToDisplay.get()).toBe(5);
  expect(saved()).toEqual([]);
  showAll(base);
  showSome(base);
  setPairsToDisplay(base, 3);
  showSome(base);
  showAll(base);
  expect(saved().map((value) => value?.pairs_to_display)).toEqual([5, 3, null]);
  expect(settings.pairsToDisplay.get()).toBe(5);
});
