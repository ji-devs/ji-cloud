// What common.test.ts leaves out of the selection and Hebrew rules of _common/src/tests.rs.
import { expect, it } from "vitest";
import type { Directions } from "../../../../contract/index";
import { wordSearchMatches } from "../../../../lib/module-body/word-puzzles";
import { newWordItem } from "../../../../lib/module-body/word-puzzles/domain";
import { generateWordSearch, gridWords } from "../../../systems/word-puzzles/word-search";
import { selectionCells, snapDirections, snapSelection, startSelection } from "./selection";

it("a slanted drag goes across or down when diagonals are off", () => {
  const dirs = snapDirections({ across: true, down: true, diagonal: false, backwards: false });
  expect(["Across", "Down"]).toContain(snapSelection([0, 0], [4, 5], dirs, 10).dir);
});

it("a drag past the edge ends in the last column, and a press selects one cell", () => {
  const dirs = snapDirections({ across: true, down: true, diagonal: true, backwards: false });
  expect(selectionCells(snapSelection([0, 8], [0, 20], dirs, 10)).at(-1)).toEqual([0, 9]);
  expect(selectionCells(startSelection(1, 1))).toEqual([[1, 1]]);
});

it("every Hebrew word goes across from a low column to a high one", () => {
  const words = ["שלום", "ספר", "כתב", "מים"].map((text, i) => newWordItem(`00000000-0000-0000-0000-00000000000${i + 1}`, text, "Teacher"));
  const across: Directions = { across: true, down: false, diagonal: false, backwards: false };
  const layout = generateWordSearch(gridWords(words, "Hebrew"), { Fixed: 8 }, across, "Hebrew", 11);
  if (layout === undefined) throw new Error("no layout");
  expect(wordSearchMatches(layout, words, "Hebrew")).toBe(true);
  expect(layout.placements.map(({ dir }) => dir)).toEqual(["Across", "Across", "Across", "Across"]);
});
