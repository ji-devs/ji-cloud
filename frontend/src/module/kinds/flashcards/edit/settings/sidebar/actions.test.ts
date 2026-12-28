import { expect, it } from "vitest";
import { createTestBase } from "../../testing";
import { setDisplayMode, setViewPairs, showAll, showSome, toggleSwap } from "./actions";

it("saves every change of the display and the face-up card, also an equal one", () => {
  const { base, saved } = createTestBase();
  setDisplayMode(base, "Double");
  setDisplayMode(base, "Single");
  toggleSwap(base);
  toggleSwap(base);
  expect(saved.map(({ display_mode, swap }) => [display_mode, swap])).toEqual([["Double", false], ["Single", false], ["Single", true], ["Single", false]]);
});

it("keeps the number inside the pairs of an ordinary JIG, zero included", () => {
  const { base, saved } = createTestBase({ pairs: 6 });
  for (const count of [0, 5, 99]) setViewPairs(base, count);
  expect(saved.map(({ view_pairs }) => view_pairs)).toEqual([0, 5, 6]);
  expect(base.extra.settings.viewPairs.get()).toBe(6);
});

it("both of show all and show some save all pairs, and the number is kept for the bubble", () => {
  const { base, saved } = createTestBase({ settings: { view_pairs: 2 } });
  const { viewAll, viewPairs } = base.extra.settings;
  expect([viewAll.get(), viewPairs.get()]).toEqual([false, 2]);
  showSome(base);
  showAll(base);
  showAll(base);
  showSome(base);
  expect(saved.map(({ view_pairs }) => view_pairs)).toEqual([null, 2]);
  expect([viewAll.get(), viewPairs.get()]).toEqual([false, 2]);
});

it("offers four pairs to a module that shows all of them", () => {
  expect(createTestBase().base.extra.settings.viewPairs.get()).toBe(4);
});

it("keeps the number of an Assess & Review activity between four and the pairs of the bank", () => {
  const { base, saved } = createTestBase({ pairs: 8, assessReview: true });
  for (const count of [1, 99, 5]) setViewPairs(base, count);
  expect(saved.map(({ view_pairs }) => view_pairs)).toEqual([4, 8, 5]);
  expect(base.perPlay.get()).toBe(5);
  showSome(base);
  expect([base.perPlay.get(), saved.length]).toEqual([5, 4]);
});

it("a bank of three pairs shows all three", () => {
  const { base, saved } = createTestBase({ pairs: 3, assessReview: true });
  for (const count of [9, 1]) setViewPairs(base, count);
  expect(saved.map(({ view_pairs }) => view_pairs)).toEqual([3, 3]);
});
