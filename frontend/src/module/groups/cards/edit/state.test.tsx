import { expect, it, vi } from "vitest";
import { flush } from "solid-js";
import { addPair, clearAll, deletePair, replaceDualList, replacePair, replaceSingleList, setBackground, setTheme } from "./actions";
import { clampPerPlay, isValid, questionTexts, setContinueNext, textOf } from "./state";
import { createTestBase, JIG, textPair, type TestBaseOptions } from "./testing";

const setup = (options: TestBaseOptions = {}) => createTestBase(options, () => undefined);
const THREE = [textPair("a", "1"), textPair("b", "2"), textPair("c", "3")];

it("makes the pairs of a list, one undo step each time", () => {
  const { base, saves, savedPairs, history } = setup();
  replaceDualList(base, [["a", "1"], ["b", "2"]]);
  expect(savedPairs()).toEqual([textPair("a", "1"), textPair("b", "2")]);
  clearAll(base);
  expect(savedPairs()).toEqual([]);
  expect(base.pairs.get()).toEqual([]);
  expect(saves).toHaveLength(2);
  history.undo();
  expect(savedPairs()).toEqual([textPair("a", "1"), textPair("b", "2")]);
});

it("makes both cards of a word in Duplicate, and an empty image in Words & Images", () => {
  const duplicate = setup({ mode: "Duplicate" });
  replaceSingleList(duplicate.base, ["a", "b"]);
  expect(duplicate.savedPairs()).toEqual([textPair("a", "a"), textPair("b", "b")]);
  const images = setup({ mode: "WordsAndImages" });
  replaceSingleList(images.base, ["a"]);
  expect(images.savedPairs()).toEqual([[{ audio: null, card_content: { Text: "a" } }, { audio: null, card_content: { Image: null } }]]);
});

it("adds, replaces and deletes a pair by its place", () => {
  const { base, savedPairs } = setup({ pairs: THREE });
  deletePair(base, 1);
  expect(savedPairs()).toEqual([THREE[0], THREE[2]]);
  addPair(base);
  expect(savedPairs()).toEqual([THREE[0], THREE[2], textPair("", "")]);
  const audio = { id: "33333333-3333-3333-3333-333333333333", lib: "User" } as const;
  const before = base.pairs.get();
  replacePair(base, 1, ([left, right]) => [left, { ...right, audio }]);
  expect(savedPairs()?.[1]).toEqual([{ audio: null, card_content: { Text: "c" } }, { audio, card_content: { Text: "3" } }]);
  // The other rows stay; this one is built again.
  expect(base.pairs.get().map((pair, at) => pair === before[at])).toEqual([true, false, true]);
});

it("starts Images mode with one pair, already saved and no undo step", () => {
  const { base, saves, history } = setup({ mode: "Images" });
  expect(base.pairs.get()).toHaveLength(1);
  expect([saves.length, history.undoable()]).toEqual([1, false]);
});

it("is valid with two pairs or more, when no card is empty", () => {
  expect(isValid(setup({ pairs: THREE.slice(0, 1) }).base.pairs.get())).toBe(false);
  expect(isValid(setup({ pairs: [...THREE, textPair(" ", "x")] }).base.pairs.get())).toBe(false);
  const { base } = setup({ pairs: THREE });
  expect(isValid(base.pairs.get())).toBe(true);
  const [first] = base.pairs.get();
  if (first !== undefined) textOf(first[0]).set("");
  expect(isValid(base.pairs.get())).toBe(false);
  expect(base.allowedStepChange("One", "Two")).toBe(false);
  expect(base.allowedStepChange("Two", "Three")).toBe(true);
});

it("continues inside the step only when it may and the step says how", () => {
  const { base, step } = setup({ pairs: THREE });
  const next = vi.fn(() => true);
  setContinueNext(base, next);
  expect(base.continueNext()).toBe(false);
  base.canContinue.set(true);
  flush();
  expect(base.canContinueNext()).toBe(true);
  expect(base.continueNext()).toBe(true);
  step.set("Two");
  expect(base.continueNext()).toBe(false);
  expect(next).toHaveBeenCalledTimes(1);
  expect(base.getAssetId()).toEqual({ jigId: JIG });
});

it("locks the content step of an Assess & Review activity", () => {
  const { base, step } = setup({ pairs: THREE, assessReview: true });
  expect(step.get()).toBe("Two");
  expect(base.isStepLocked?.("One")).toBe(true);
  expect(base.allowedStepChange("Two", "One")).toBe(false);
  expect(questionTexts(base.pairs.get())).toEqual(["a", "b", "c"]);
  expect(clampPerPlay(base, 0)).toBeGreaterThan(0);
  expect(clampPerPlay(setup().base, 0)).toBe(0);
});

it("saves the theme and the background", () => {
  const { base, saves } = setup();
  setTheme(base, "Jigzi");
  setBackground(base, { Color: { r: 1, g: 2, b: 3, a: 4 } });
  setBackground(base, null);
  expect(saves.map((raw) => [raw.content?.base.theme, raw.content?.base.background])).toEqual([
    ["Jigzi", null],
    ["Jigzi", { Color: { r: 1, g: 2, b: 3, a: 4 } }],
    ["Jigzi", null],
  ]);
});
