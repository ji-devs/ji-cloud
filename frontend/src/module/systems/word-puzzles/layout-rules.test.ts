// What word-puzzles.test.ts leaves out of word-puzzles/_common/src/tests.rs.
import { expect, it } from "vitest";
import type { CrosswordLayout, Directions, WordItem } from "../../../contract/index";
import { crosswordMatches, crosswordPath, crosswordSolution } from "../../../lib/module-body/word-puzzles";
import { newWordItem } from "../../../lib/module-body/word-puzzles/domain";
import { gridLetters } from "../../../lib/module-body/word-puzzles/validation";
import { fillerLetters } from "./alphabet";
import { generateCrossword } from "./crossword";
import { generateWordSearch, gridWords } from "./word-search";

const items = (...texts: string[]): WordItem[] => texts.map((text, i) => newWordItem(`00000000-0000-0000-0000-00000000000${i + 1}`, text, "Teacher"));
const EIGHT = items("Maccabee", "Dreidel", "Menorah", "Shamash", "Latkes", "Candle", "Gelt", "Oil");
const FIVE = items("Maccabee", "Candle", "Dreidel", "Latkes", "Gelt");
const seeds = (count: number): number[] => Array.from({ length: count }, (_, seed) => seed);

/** Entries of one direction share no square, squares touch only inside one word, and the numbers go in reading order from 1. */
function expectValid(layout: CrosswordLayout, words: readonly WordItem[]): void {
  expect(crosswordMatches(layout, words, "English")).toBe(true);
  const solution = crosswordSolution(layout, words, "English") ?? [];
  const owner = { across: new Map<number, string>(), down: new Map<number, string>() };
  for (const entry of layout.entries) {
    const word = words.find(({ id }) => id === entry.word_id);
    const own = owner[entry.across ? "across" : "down"];
    for (const [row, col] of crosswordPath(entry, gridLetters(word?.text ?? "", "English").length)) {
      expect(own.has(row * layout.cols + col), "two entries overlap").toBe(false);
      own.set(row * layout.cols + col, entry.word_id);
    }
  }
  solution.forEach((letter, at) => {
    if (letter === undefined) return;
    if ((at + 1) % layout.cols !== 0 && solution[at + 1] !== undefined) expect(owner.across.get(at) ?? "none").toBe(owner.across.get(at + 1));
    if (solution[at + layout.cols] !== undefined) expect(owner.down.get(at) ?? "none").toBe(owner.down.get(at + layout.cols));
  });
  let last = { at: -1, number: 0 };
  for (const { row, col, number } of layout.entries) {
    const at = row * layout.cols + col;
    expect(number).toBeGreaterThanOrEqual(1);
    if (at !== last.at) expect(number).toBeGreaterThan(last.number);
    last = { at, number };
  }
}

it("a word search of eight words has eight placements and only letters of the language, for 100 seeds", () => {
  const all: Directions = { across: true, down: true, diagonal: true, backwards: true };
  const letters = fillerLetters("English");
  for (const seed of seeds(100)) {
    const layout = generateWordSearch(gridWords(EIGHT, "English"), { Fixed: 10 }, all, "English", seed);
    expect(layout?.placements).toHaveLength(8);
    expect(layout?.cells.filter((cell) => !letters.includes(cell))).toEqual([]);
  }
});

it("a crossword of eight words places or lists every word, for 20 seeds", () => {
  for (const seed of seeds(20)) {
    const layout = generateCrossword(gridWords(EIGHT, "English"), seed);
    expect(layout.entries.length + layout.unplaced.length).toBe(8);
    expectValid(layout, EIGHT);
  }
});

it("a crossword of five words has its numbers in reading order, for 100 seeds", () => {
  for (const seed of seeds(100)) expectValid(generateCrossword(gridWords(FIVE, "English"), seed), FIVE);
});

it("a grid word has no nikud and keeps its final form", () => {
  expect(gridLetters("סְבִיבוֹן", "Hebrew")).toEqual(["ס", "ב", "י", "ב", "ו", "ן"]);
});
