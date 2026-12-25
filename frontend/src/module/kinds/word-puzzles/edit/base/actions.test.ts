import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { random } from "../../../../../lib/random";
import {
  addWord, commitClue, commitWord, ensureLayouts, inputWord, regenerate, removeWord, selectWord, setDirections, setGridSize, setMode, setPerPlay, setTopic, shuffle, updateSettings,
} from "./actions";
import { isReady } from "./state";
import { createTestBase, EMPTY } from "./testing";

beforeEach(() => void vi.spyOn(random, "next").mockReturnValue(0.5));
afterEach(() => vi.restoreAllMocks());

const HALF_SEED = 2147483647;
const contentOf = ({ base }: ReturnType<typeof createTestBase>) => ({
  words: base.words.get(),
  topic: base.topic.get(),
  mode: base.mode.get(),
  wordSearch: base.wordSearch.get(),
  crossword: base.crossword.get(),
  assessReview: base.assessReview,
});

it("a word that is left is the teacher's, loses its suggested clue, and both grids keep their seed", () => {
  const { base, last, saves } = createTestBase();
  inputWord(base, 5, "Candles");
  expect([saves.length, base.noteClosed.get()]).toEqual([0, true]);
  commitWord(base, 5, " Candles ");
  expect(last()?.words[5]).toMatchObject({ text: "Candles", origin: "Teacher", clue: { text: "", origin: "Suggested" } });
  expect([last()?.word_search?.seed, last()?.crossword?.seed]).toEqual([7, 7]);
});

it("a row that is left unchanged stays a suggestion", () => {
  const { base, last } = createTestBase();
  commitWord(base, 0, "Maccabee");
  expect(last()?.words[0]).toMatchObject({ origin: "Suggested", clue: { text: "Jewish heroes of the Hanukkah story" } });
});

it("a wrong word clears both grids, and they come back with a new seed and the size Auto", () => {
  const { base, last } = createTestBase();
  setGridSize(base, { Fixed: 12 });
  expect(last()?.word_search).toMatchObject({ size: 12, seed: 7 });
  commitWord(base, 7, "Oil2");
  expect([last()?.word_search, last()?.crossword]).toEqual([null, null]);
  setGridSize(base, { Fixed: 8 });
  commitWord(base, 7, "Oil");
  expect(last()?.word_search).toMatchObject({ seed: HALF_SEED, grid_size: "Auto" });
});

it("shuffle gives a new seed to the grid of the mode only", () => {
  const { base, last } = createTestBase();
  shuffle(base);
  expect([last()?.word_search?.seed, last()?.crossword?.seed]).toEqual([HALF_SEED, 7]);
  setMode(base, "Crossword");
  shuffle(base);
  expect(last()?.crossword?.seed).toBe(HALF_SEED);
});

it("removing a row keeps the selection on its word", () => {
  const { base } = createTestBase();
  selectWord(base, 4, "WordSound");
  removeWord(base, 1);
  expect([base.selected.get(), base.panel.get()]).toEqual([3, "WordSound"]);
  removeWord(base, 3);
  expect([base.selected.get(), base.panel.get()]).toEqual([undefined, undefined]);
});

it("a selected row turns an open panel into the sound one, and opens none", () => {
  const { base } = createTestBase();
  selectWord(base, 1);
  expect(base.panel.get()).toBeUndefined();
  selectWord(base, 1, "WordPicture");
  selectWord(base, 2);
  expect(base.panel.get()).toBe("WordSound");
});

it("fifteen rows at most", () => {
  const { base } = createTestBase();
  for (let i = 0; i < 10; i += 1) addWord(base);
  expect([base.words.get().length, base.selected.get()]).toEqual([15, 14]);
});

it("the instructions follow the topic and the mode while they are the default", () => {
  const { base, last } = createTestBase();
  setTopic(base, { ...base.topic.get(), text: "Purim" });
  expect(last()?.base.instructions.text).toBe("Find the Purim words");
  setMode(base, "Crossword");
  expect(last()?.base.instructions.text).toBe("Solve the Purim crossword");
  // An empty topic leaves them, and then they no longer follow.
  setTopic(base, { ...base.topic.get(), text: "" });
  setTopic(base, { ...base.topic.get(), text: "Pesach" });
  expect(last()?.base.instructions.text).toBe("Solve the Purim crossword");
});

it("a clue that is left is trimmed, cut to 80 characters and the teacher's", () => {
  const { base, last } = createTestBase({ mode: "Crossword" });
  commitClue(base, 7, `  ${"y".repeat(90)}`);
  expect(last()?.words[7]?.clue).toMatchObject({ text: "y".repeat(80), origin: "Teacher" });
});

it("another direction makes the grid again; the last one stays on", () => {
  const { base, last } = createTestBase();
  setDirections(base, { diagonal: false });
  expect(last()?.word_search?.cells.slice(0, 11).join("")).toBe("VVCMNFIGELT");
  setDirections(base, { down: false });
  expect(last()?.word_search?.cells.slice(0, 11).join("")).toBe("GZQYGJITOIL");
  setDirections(base, { across: false });
  expect(last()?.play_settings.directions).toEqual({ across: true, down: false, diagonal: false, backwards: false });
  updateSettings(base, { hints: false });
  expect(last()?.play_settings.hints).toBe(false);
});

it("missing grids are made once, and none for words that do not fit", () => {
  const missing = createTestBase({ change: (content) => ({ ...content, crossword: null }) });
  ensureLayouts(missing.base);
  expect([missing.saves.length, missing.last()?.crossword?.seed, missing.last()?.word_search?.seed]).toEqual([1, HALF_SEED, 7]);
  const empty = createTestBase({ change: EMPTY });
  ensureLayouts(empty.base);
  expect(empty.saves).toEqual([]);
});

it("is ready with four valid words and their grid", () => {
  const test = createTestBase();
  expect(isReady(contentOf(test))).toBe(true);
  inputWord(test.base, 0, "Maccabees");
  expect(isReady(contentOf(test))).toBe(false);
  expect(isReady(contentOf(createTestBase({ change: EMPTY })))).toBe(false);
});

it("Assess & Review: a sample that is not saved, and the questions per play in their range", () => {
  const { base, last } = createTestBase({
    change: (content) => ({ ...content, word_search: null, crossword: null, assess_review: { questions_per_play: 4, ai_mode: "Crossword" } }),
  });
  regenerate(base);
  expect(base.wordSearch.get()?.cells.slice(0, 10).join("")).toBe("WTMRBTMNJV");
  setPerPlay(base, 40);
  expect(last()).toMatchObject({ word_search: null, crossword: null, assess_review: { questions_per_play: 8, ai_mode: "Crossword" } });
  setMode(base, "Crossword");
  expect(last()).toMatchObject({ mode: "Crossword", word_search: null, crossword: null });
  expect(base.crossword.get()?.entries.length).toBeGreaterThanOrEqual(4);
});
