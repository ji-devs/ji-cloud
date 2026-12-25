// The rules of the generators in word-puzzles/_common/src/tests.rs, and the grids the Rust gave for fixed seeds (golden.ts).
import { describe, expect, it } from "vitest";
import type { CrosswordLayout, Directions, WordItem, WordLanguage, WordSearchLayout } from "../../../contract/index";
import { crosswordMatches, crosswordPath, crosswordSolution, wordSearchMatches } from "../../../lib/module-body/word-puzzles";
import { allowedDirections, newWordItem, sameLetter } from "../../../lib/module-body/word-puzzles/domain";
import { gridLetters } from "../../../lib/module-body/word-puzzles/validation";
import { fillerLetters, keyboardRows, letterTiles, normalizeKey } from "./alphabet";
import { createBoard, entriesAt, entryAt, firstOpenCell, generateCrossword, isBoardFull, isEntryRight, isRight, wrongCells } from "./crossword";
import { GOLDEN, goldenWords } from "./golden";
import { autoSize, generateWordSearch, gridWords, wasEnlarged } from "./word-search";

const items = (...texts: string[]): WordItem[] => texts.map((text, i) => newWordItem(`00000000-0000-0000-0000-00000000000${i + 1}`, text, "Teacher"));
const DEFAULT_DIRECTIONS: Directions = { across: true, down: true, diagonal: true, backwards: false };
const ALL: Directions = { ...DEFAULT_DIRECTIONS, backwards: true };
const EIGHT = items("Maccabee", "Dreidel", "Menorah", "Shamash", "Latkes", "Candle", "Gelt", "Oil");
const FIVE = items("Maccabee", "Candle", "Dreidel", "Latkes", "Gelt");
const seeds = (count: number): number[] => Array.from({ length: count }, (_, seed) => seed);
const rowsOf = ({ cells, size }: WordSearchLayout): string => cells.join("").match(new RegExp(`.{${size}}`, "gu"))?.join(" ") ?? "";
const need = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("nothing was made");
  return value;
};

describe("the grids of the Rust generators", () => {
  it.each(GOLDEN.wordSearches)("word search $language, seed $seed", ({ language, seed, size, rows, placements }) => {
    const layout = need(generateWordSearch(gridWords(goldenWords(language), language), "Auto", DEFAULT_DIRECTIONS, language, seed));
    expect(layout).toMatchObject({ size, seed, grid_size: "Auto" });
    expect(rowsOf(layout)).toBe(rows);
    expect(layout.placements.map(({ row, col, dir }) => [row, col, dir])).toEqual(placements);
    expect(layout.placements.map(({ word_id }) => word_id)).toEqual(goldenWords(language).map(({ id }) => id));
  });

  it("the first four words", () => {
    const { seed, size, rows } = GOLDEN.firstFourWords;
    const layout = need(generateWordSearch(gridWords(goldenWords("English").slice(0, 4), "English"), "Auto", DEFAULT_DIRECTIONS, "English", seed));
    expect([layout.size, rowsOf(layout)]).toEqual([size, rows]);
  });

  it.each(GOLDEN.crosswords)("crossword $language, seed $seed", ({ language, seed, rows, cols, entries }) => {
    const words = goldenWords(language);
    const layout = generateCrossword(gridWords(words, language), seed);
    expect(layout).toMatchObject({ rows, cols, unplaced: [], seed });
    expect(layout.entries.map(({ number, word_id, across, row, col }) => [number, words.find(({ id }) => id === word_id)?.text, across, row, col])).toEqual(entries);
  });
});

describe("the word search generator", () => {
  function expectValid(layout: WordSearchLayout, words: readonly WordItem[], directions: Directions): void {
    expect(wordSearchMatches(layout, words, "English")).toBe(true);
    expect(layout.placements.every(({ dir }) => allowedDirections(directions).includes(dir))).toBe(true);
  }

  it("places every word in 10 × 10 for 100 seeds", () => {
    for (const seed of seeds(100)) {
      const layout = need(generateWordSearch(gridWords(EIGHT, "English"), { Fixed: 10 }, ALL, "English", seed));
      expect(layout.size).toBe(10);
      expectValid(layout, EIGHT, ALL);
    }
  });

  it.each([
    { across: true, down: false, diagonal: false, backwards: false },
    { across: false, down: true, diagonal: false, backwards: true },
    { across: false, down: false, diagonal: true, backwards: false },
  ])("uses the directions %o only", (directions) => {
    for (const seed of seeds(100)) expectValid(need(generateWordSearch(gridWords(EIGHT, "English"), { Fixed: 10 }, directions, "English", seed)), EIGHT, directions);
  });

  it("gives the same grid for the same seed only", () => {
    const make = (seed: number) => generateWordSearch(gridWords(EIGHT, "English"), "Auto", DEFAULT_DIRECTIONS, "English", seed);
    expect(make(42)).toEqual(make(42));
    expect(make(42)?.cells).not.toEqual(make(43)?.cells);
  });

  it("chooses the size, and a larger one for words that do not fit", () => {
    expect(autoSize(gridWords(EIGHT, "English"))).toBe(11);
    expect(autoSize(gridWords(items("cat", "dog", "owl", "bee"), "English"))).toBe(8);
    const long = items("Chanukiyah", "Sufganiyot", "Maccabees", "Celebrate");
    const layout = need(generateWordSearch(gridWords(long, "English"), { Fixed: 8 }, DEFAULT_DIRECTIONS, "English", 3));
    expect(layout.size).toBeGreaterThanOrEqual(10);
    expect(layout.grid_size).toEqual({ Fixed: 8 });
    expect(wasEnlarged(layout)).toBe(true);
    expect(wasEnlarged({ ...layout, grid_size: "Auto" })).toBe(false);
  });

  it("makes nothing without words, with an empty one or with one longer than the largest grid", () => {
    const make = (...texts: string[]) => generateWordSearch(gridWords(items(...texts), "English"), "Auto", DEFAULT_DIRECTIONS, "English", 1);
    expect([make(), make("cat", " "), make("abcdefghijklmnopq")]).toEqual([undefined, undefined, undefined]);
  });
});

describe("the crossword generator", () => {
  /** Two white squares touch only inside one word. */
  function expectValid(layout: CrosswordLayout, words: readonly WordItem[], language: WordLanguage): void {
    expect(crosswordMatches(layout, words, language)).toBe(true);
    const { cols, entries } = layout;
    const solution = need(crosswordSolution(layout, words, language));
    const owner = { across: new Map<number, string>(), down: new Map<number, string>() };
    for (const entry of entries) {
      const length = gridLetters(need(words.find(({ id }) => id === entry.word_id)).text, language).length;
      for (const [row, col] of crosswordPath(entry, length)) owner[entry.across ? "across" : "down"].set(row * cols + col, entry.word_id);
    }
    solution.forEach((letter, at) => {
      if (letter === undefined) return;
      if ((at + 1) % cols !== 0 && solution[at + 1] !== undefined) expect(owner.across.get(at) ?? "none").toBe(owner.across.get(at + 1));
      if (solution[at + cols] !== undefined) expect(owner.down.get(at) ?? "none").toBe(owner.down.get(at + cols));
    });
    expect(entries[0]?.number).toBe(1);
  }

  it("places at least four of five words for 100 seeds", () => {
    for (const seed of seeds(100)) {
      const layout = generateCrossword(gridWords(FIVE, "English"), seed);
      expect(layout.entries.length).toBeGreaterThanOrEqual(4);
      expectValid(layout, FIVE, "English");
    }
  });

  it("lists the words that share no letter as unplaced", () => {
    const apart = items("cat", "dog", "fish", "bunny");
    const layout = generateCrossword(gridWords(apart, "English"), 1);
    expect(layout.unplaced).not.toEqual([]);
    expectValid(layout, apart, "English");
    expect(generateCrossword([], 3)).toEqual({ rows: 0, cols: 0, entries: [], unplaced: [], seed: 3 });
  });

  it("the board checks what is typed", () => {
    const board = need(createBoard(generateCrossword(gridWords(FIVE, "English"), 5), FIVE, "English"));
    expect(isBoardFull(board, [])).toBe(false);
    expect(isBoardFull(board, board.solution)).toBe(true);
    expect(wrongCells(board, board.solution)).toEqual([]);
    expect(board.entries.every((_, entry) => isEntryRight(board, entry, board.solution))).toBe(true);
    const first = need(board.entries[0]?.cells[0]);
    const wrong = board.solution.with(first, "Z");
    expect([wrongCells(board, wrong), firstOpenCell(board, 0, wrong), isEntryRight(board, 0, wrong)]).toEqual([[first], first, false]);
    expect(isEntryRight(board, 0, board.solution.with(first, board.solution[first]?.toLowerCase()))).toBe(true);
    expect(firstOpenCell(board, 0, board.solution)).toBeUndefined();
    expect(isEntryRight(board, 99, board.solution)).toBe(false);
  });

  it("a crossing belongs to two entries, any other square to one", () => {
    const board = need(createBoard(generateCrossword(gridWords(FIVE, "English"), 5), FIVE, "English"));
    const cells = board.solution.flatMap((letter, cell) => (letter === undefined ? [] : [{ cell, ...entriesAt(board, cell) }]));
    const crossing = need(cells.find(({ across, down }) => across !== undefined && down !== undefined));
    expect([entryAt(board, crossing.cell, true), entryAt(board, crossing.cell, false)]).toEqual([crossing.across, crossing.down]);
    const single = need(cells.find(({ across }) => across === undefined));
    expect(entryAt(board, single.cell, true)).toBe(single.down);
  });

  it("no board for a layout of other words", () => {
    const layout = generateCrossword(gridWords(FIVE, "English"), 5);
    expect(createBoard(layout, EIGHT.slice(4), "English")).toBeUndefined();
  });
});

describe("Hebrew", () => {
  it("final forms stay in the grid and match the regular letters", () => {
    const words = items("סְבִיבוֹן", "חֲנֻכִּיָּה", "לְבִיבוֹת", "נֵרוֹת", "שַׁמָּשׁ");
    const board = need(createBoard(generateCrossword(gridWords(words, "Hebrew"), 9), words, "Hebrew"));
    const nun = board.solution.indexOf("ן");
    expect(nun).not.toBe(-1);
    expect(["נ", "ן", "כ", undefined].map((letter) => isRight(board, nun, letter))).toEqual([true, true, false, false]);
    expect([sameLetter("ך", "כ"), sameLetter("ץ", "צ"), sameLetter("a", "A"), sameLetter("é", "É")]).toEqual([true, true, true, false]);
    expect(fillerLetters("Hebrew").filter((letter) => "ךםןףץ".includes(letter))).toEqual([]);
    expect([fillerLetters("Hebrew").length, fillerLetters("English").length]).toEqual([22, 26]);
  });
});

it("keyboards, keys and tiles", () => {
  expect(keyboardRows("Hebrew")[0]).toEqual(["ק", "ר", "א", "ט", "ו", "ן", "ם", "פ"]);
  expect(keyboardRows("Hebrew").flat()).toHaveLength(27);
  expect(new Set(keyboardRows("English").flat()).size).toBe(26);
  expect(normalizeKey("a", "English")).toBe("A");
  expect(normalizeKey("ש", "Hebrew")).toBe("ש");
  expect([normalizeKey("ש", "English"), normalizeKey("Shift", "English"), normalizeKey("é", "English"), normalizeKey("a", "Hebrew")]).toEqual([undefined, undefined, undefined, undefined]);
  const letters = gridLetters("Candle", "English");
  const tiles = letterTiles(letters, "English", 4);
  const decoys = [...tiles];
  for (const letter of letters) decoys.splice(decoys.indexOf(letter), 1);
  expect([tiles.length, decoys.length, decoys.some((letter) => letters.includes(letter))]).toEqual([8, 2, false]);
  expect(letterTiles(letters, "English", 4)).toEqual(tiles);
});
