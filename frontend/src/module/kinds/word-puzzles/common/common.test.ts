// The rules of _common/src/tests.rs for scoring, the selection, the colors, the texts and the sample.
import { describe, expect, it } from "vitest";
import type { Directions, WordItem, WordPuzzlesMode } from "../../../../contract/index";
import { DIRECTION_DELTA, isWordPuzzlesContentComplete } from "../../../../lib/module-body/word-puzzles";
import { newWordItem } from "../../../../lib/module-body/word-puzzles/domain";
import { generateWordSearch, gridWords } from "../../../systems/word-puzzles/word-search";
import { WORD_COLORS, wordColor } from "./colors";
import { sampleContent } from "./debug";
import { isBetter, points, score, stars } from "./scoring";
import { matchWord, selectionCells, snapDirections, snapSelection, startSelection } from "./selection";
import { formatTime, nOfM, playerStrings } from "./strings";

const items = (...texts: string[]): WordItem[] => texts.map((text, i) => newWordItem(`00000000-0000-0000-0000-00000000000${i + 1}`, text, "Teacher"));
const DEFAULT_DIRECTIONS: Directions = { across: true, down: true, diagonal: true, backwards: false };
const EIGHT = items("Maccabee", "Dreidel", "Menorah", "Shamash", "Latkes", "Candle", "Gelt", "Oil");
const need = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("nothing was made");
  return value;
};

describe("a Hebrew grid", () => {
  it("a word across starts at a low column, and a drag that way selects it", () => {
    const words = items("שלום", "ספר", "כתב", "מים");
    const directions: Directions = { across: true, down: false, diagonal: false, backwards: false };
    const layout = need(generateWordSearch(gridWords(words, "Hebrew"), { Fixed: 8 }, directions, "Hebrew", 11));
    const { row, col } = need(layout.placements[0]);
    const selection = snapSelection([row, col], [row, col + 3], snapDirections(directions), layout.size);
    expect(selection.length).toBe(4);
    expect(matchWord(selection, layout, words, [], "Hebrew")).toBe(words[0]?.id);
  });
});

it("scores, stars and points", () => {
  const scores = [[8, 8, 1], [5, 5, 2], [8, 8, 0], [1, 8, 5], [0, 8, 0], [2, 3, 0], [3, 0, 0], [9, 8, 0]] as const;
  expect(scores.map(([found, total, hints]) => score(found, total, hints))).toEqual([95, 90, 100, 0, 0, 67, 0, 100]);
  expect([100, 90, 89, 70, 69, 0].map(stars)).toEqual([3, 3, 2, 2, 1, 1]);
  expect([points(95, 8), points(100, 5), points(0, 5)]).toEqual([15, 10, 0]);
  const best = { score: 80, hints: 1 };
  expect([isBetter(80, 2, undefined), isBetter(81, 2, best), isBetter(80, 0, best), isBetter(80, 1, best), isBetter(79, 0, best)]).toEqual([true, true, true, false, false]);
});

describe("the selection", () => {
  const across: Directions = { across: true, down: true, diagonal: false, backwards: false };

  it("snaps to the nearest allowed direction and stays in the grid", () => {
    const dirs = snapDirections(across);
    expect(dirs).toEqual(["Across", "Down", "AcrossBack", "DownBack"]);
    expect(snapSelection([2, 2], [3, 6], dirs, 10)).toEqual({ row: 2, col: 2, dir: "Across", length: 5 });
    expect(snapSelection([2, 6], [2, 2], dirs, 10)).toEqual({ row: 2, col: 6, dir: "AcrossBack", length: 5 });
    // Halfway between two directions, the first of the list.
    expect(snapSelection([0, 0], [4, 4], dirs, 10)).toEqual({ row: 0, col: 0, dir: "Across", length: 5 });
    const all = snapDirections(DEFAULT_DIRECTIONS);
    expect(snapSelection([0, 0], [4, 5], all, 10)).toEqual({ row: 0, col: 0, dir: "DiagonalDown", length: 6 });
    expect(snapSelection([0, 8], [0, 20], all, 10)).toEqual({ row: 0, col: 8, dir: "Across", length: 2 });
    expect(snapSelection([0, 9], [0, 20], all, 10)).toEqual(startSelection(0, 9));
    expect(snapSelection([3, 3], [3, 3], all, 10)).toEqual(startSelection(3, 3));
    expect(selectionCells({ row: 5, col: 1, dir: "DiagonalUp", length: 3 })).toEqual([[5, 1], [4, 2], [3, 3]]);
  });

  it("matches a word both ways until it is found", () => {
    const layout = need(generateWordSearch(gridWords(EIGHT, "English"), "Auto", DEFAULT_DIRECTIONS, "English", 1));
    const dirs = snapDirections(DEFAULT_DIRECTIONS);
    for (const { row, col, dir, word_id } of layout.placements) {
      const length = need(EIGHT.find(({ id }) => id === word_id)).text.length;
      const [dr, dc] = DIRECTION_DELTA[dir];
      const end = [row + dr * (length - 1), col + dc * (length - 1)] as const;
      const forward = snapSelection([row, col], end, dirs, layout.size);
      const match = (selection: typeof forward, found: string[]) => matchWord(selection, layout, EIGHT, found, "English");
      expect(match(forward, [])).toBe(word_id);
      expect(match(snapSelection(end, [row, col], dirs, layout.size), [])).toBe(word_id);
      expect(match(forward, [word_id])).toBeUndefined();
      expect(match({ ...forward, length: length - 1 }, [])).toBeUndefined();
    }
  });
});

it("strings and the clock", () => {
  expect([nOfM(playerStrings("English"), 4, 8), nOfM(playerStrings("Hebrew"), 4, 8)]).toEqual(["4 of 8", "4 / 8"]);
  expect(playerStrings("Hebrew").wordsToFind).toBe("מָה לְחַפֵּשׂ?");
  expect([formatTime(161), formatTime(9), formatTime(600)]).toEqual(["2:41", "0:09", "10:00"]);
});

it("colors start again after the last", () => {
  expect([wordColor(0), wordColor(7), wordColor(8)]).toEqual([WORD_COLORS[0], WORD_COLORS[7], WORD_COLORS[0]]);
});

it.each(["WordSearch", "Crossword"] satisfies WordPuzzlesMode[])("the sample is complete: %s", (mode) => {
  expect([isWordPuzzlesContentComplete(sampleContent(mode, "English")), isWordPuzzlesContentComplete(sampleContent(mode, "Hebrew"))]).toEqual([true, true]);
});
