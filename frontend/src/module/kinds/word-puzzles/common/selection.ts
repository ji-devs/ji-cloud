// The selection of a word search: a drag from a first letter snaps to the nearest allowed direction, and matches a word that
// was not found yet, read either way.
//
// Owns: entry/module/word-puzzles/_common/src/selection.rs. Cells are in logical order (column 0 is the rightmost in Hebrew);
// the grid component mirrors the pointer. Consumers: play/base/game. Cases: common.test.ts.
import type { Direction, Directions, WordItem, WordLanguage, WordSearchLayout } from "../../../../contract/index";
import { DIRECTION_DELTA, wordSearchCell } from "../../../../lib/module-body/word-puzzles";
import { gridLetters } from "../../../../lib/module-body/word-puzzles/validation";
import { allowedDirections, reversedDirection, sameLetter } from "../../../../lib/module-body/word-puzzles/domain";

export type GridCell = readonly [row: number, col: number];

export interface Selection {
  readonly row: number;
  readonly col: number;
  /** Undefined while one cell is selected. */
  readonly dir: Direction | undefined;
  /** At least 1. */
  readonly length: number;
}

/** Selection::start */
export const startSelection = (row: number, col: number): Selection => ({ row, col, dir: undefined, length: 1 });

const delta = (dir: Direction | undefined): readonly [number, number] => (dir === undefined ? [0, 0] : DIRECTION_DELTA[dir]);

/** Selection::cells, in order. */
export function selectionCells({ row, col, dir, length }: Selection): GridCell[] {
  const [dr, dc] = delta(dir);
  return Array.from({ length }, (_, i) => [row + dr * i, col + dc * i]);
}

/** snap_directions: the allowed directions and their reverses, so a word can be dragged from either end. */
export function snapDirections(directions: Directions): Direction[] {
  return [...new Set([...allowedDirections(directions), ...allowedDirections(directions).map(reversedDirection)])];
}

/** snap: the selection from its first cell towards another, in the nearest of `directions` and inside the grid. */
export function snapSelection([row, col]: GridCell, [toRow, toCol]: GridCell, directions: readonly Direction[], size: number): Selection {
  const [dr, dc] = [toRow - row, toCol - col];
  if (dr === 0 && dc === 0) return startSelection(row, col);
  const angle = Math.atan2(dr, dc);
  let nearest: { readonly dir: Direction; readonly turn: number } | undefined;
  for (const dir of directions) {
    const [r, c] = DIRECTION_DELTA[dir];
    const difference = Math.abs(Math.atan2(r, c) - angle);
    const turn = Math.min(difference, 2 * Math.PI - difference);
    if (nearest === undefined || turn < nearest.turn) nearest = { dir, turn };
  }
  if (nearest === undefined) return startSelection(row, col);
  const [stepRow, stepCol] = DIRECTION_DELTA[nearest.dir];
  let length = projection(dr * stepRow, dc * stepCol, stepRow !== 0 && stepCol !== 0) + 1;
  while (length > 1 && !isInside(row + stepRow * (length - 1), col + stepCol * (length - 1), size)) length -= 1;
  return { row, col, dir: length > 1 ? nearest.dir : undefined, length };
}

/** The steps along the direction. */
const projection = (rows: number, cols: number, isDiagonal: boolean): number => Math.max(0, isDiagonal ? Math.round((rows + cols) / 2) : rows + cols);

const isInside = (row: number, col: number, size: number): boolean => row >= 0 && col >= 0 && row < size && col < size;

/** match_word: the first word of the list that was not found yet and that the selection spells. */
export function matchWord(
  selection: Selection,
  layout: WordSearchLayout,
  words: readonly WordItem[],
  found: readonly string[],
  language: WordLanguage,
): string | undefined {
  if (selection.length < 2) return undefined;
  const letters = selectionCells(selection).flatMap(([row, col]) => wordSearchCell(layout, row, col) ?? []);
  if (letters.length < selection.length) return undefined;
  const backwards = letters.toReversed();
  const spells = (word: readonly string[], reading: readonly string[]): boolean =>
    word.length === reading.length && word.every((letter, i) => sameLetter(letter, reading[i] ?? ""));
  return words.find(({ id, text }) => {
    if (found.includes(id)) return false;
    const word = gridLetters(text, language);
    return spells(word, letters) || spells(word, backwards);
  })?.id;
}
