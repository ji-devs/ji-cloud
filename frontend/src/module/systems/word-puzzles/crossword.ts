// The crossword generator, and the board a crossword is played on.
//
// Owns: entry/module/word-puzzles/_common/src/crossword.rs. The same words and seed give the layout the Rust gave: one of the
// longest words first, then each word at the crossing with the most intersections and the smallest box; of ORDERS_TRIED
// random orders the one with the most words, then the smallest area. Rows and columns are in logical order: column 0 is
// drawn at the right in Hebrew.
// Consumers: module/kinds/word-puzzles, pages/kids/studio. Cases: word-puzzles.test.ts.
import type { CrosswordEntry, CrosswordLayout, WordItem, WordLanguage } from "../../../contract/index";
import { index } from "../../../lib/crash";
import { crosswordPath, crosswordSolution } from "../../../lib/module-body/word-puzzles";
import { gridLetters } from "../../../lib/module-body/word-puzzles/validation";
import { sameLetter } from "../../../lib/module-body/word-puzzles/domain";
import { createRng } from "./rng";
import type { GridWord } from "./word-search";

/** Word orders tried per layout. */
export const ORDERS_TRIED = 50;

interface Spot {
  readonly row: number;
  readonly col: number;
  readonly across: boolean;
}

interface Placed extends Spot {
  readonly word: number;
}

interface Cell {
  readonly row: number;
  readonly col: number;
  readonly letter: string;
  /** Used by a word across, by a word down. */
  across: boolean;
  down: boolean;
}

interface Box {
  readonly minRow: number;
  readonly maxRow: number;
  readonly minCol: number;
  readonly maxCol: number;
}

const boxArea = ({ minRow, maxRow, minCol, maxCol }: Box): number => (maxRow - minRow + 1) * (maxCol - minCol + 1);

function joinBox(a: Box | undefined, b: Box): Box {
  if (a === undefined) return b;
  return {
    minRow: Math.min(a.minRow, b.minRow),
    maxRow: Math.max(a.maxRow, b.maxRow),
    minCol: Math.min(a.minCol, b.minCol),
    maxCol: Math.max(a.maxCol, b.maxCol),
  };
}

function wordBox({ row, col, across }: Spot, length: number): Box {
  return { minRow: row, maxRow: across ? row : row + length - 1, minCol: col, maxCol: across ? col + length - 1 : col };
}

const cellKey = (row: number, col: number): string => `${row},${col}`;

/** The words placed so far, on a grid that grows in every direction. */
class Grid {
  private readonly cells = new Map<string, Cell>();
  readonly placed: Placed[] = [];
  box: Box | undefined;

  get area(): number {
    return this.box === undefined ? 0 : boxArea(this.box);
  }

  private isOccupied(row: number, col: number): boolean {
    return this.cells.has(cellKey(row, col));
  }

  /** The number of crossings when the word fits here. */
  private crossings(letters: readonly string[], { row, col, across }: Spot): number | undefined {
    const [dr, dc] = across ? [0, 1] : [1, 0];
    // The squares right before and after the word stay empty.
    if (this.isOccupied(row - dr, col - dc) || this.isOccupied(row + dr * letters.length, col + dc * letters.length)) return undefined;
    let count = 0;
    for (const [i, letter] of letters.entries()) {
      const [r, c] = [row + dr * i, col + dc * i];
      const cell = this.cells.get(cellKey(r, c));
      if (cell === undefined) {
        // A new square does not sit beside another word.
        if (this.isOccupied(r + dc, c + dr) || this.isOccupied(r - dc, c - dr)) return undefined;
      } else {
        if (cell.letter !== letter || (across ? cell.across : cell.down)) return undefined;
        count += 1;
      }
    }
    return count;
  }

  place(word: number, letters: readonly string[], spot: Spot): void {
    const { row, col, across } = spot;
    for (const [i, letter] of letters.entries()) {
      const [r, c] = across ? [row, col + i] : [row + i, col];
      const cell = this.cells.get(cellKey(r, c)) ?? { row: r, col: c, letter, across: false, down: false };
      this.cells.set(cellKey(r, c), cell);
      if (across) cell.across = true;
      else cell.down = true;
    }
    this.box = joinBox(this.box, wordBox(spot, letters.length));
    this.placed.push({ word, ...spot });
  }

  /** The crossing with the most intersections, then the smallest area; the first of equals in reading order. */
  bestSpot(letters: readonly string[]): Spot | undefined {
    let best: { readonly spot: Spot; readonly crossings: number; readonly area: number } | undefined;
    const cells = [...this.cells.values()].sort((a, b) => a.row - b.row || a.col - b.col);
    for (const { row, col, letter: existing } of cells) {
      for (const [i, letter] of letters.entries()) {
        if (letter !== existing) continue;
        for (const spot of [{ row, col: col - i, across: true }, { row: row - i, col, across: false }]) {
          const crossings = this.crossings(letters, spot);
          if (crossings === undefined) continue;
          const area = boxArea(joinBox(this.box, wordBox(spot, letters.length)));
          if (best === undefined || crossings > best.crossings || (crossings === best.crossings && area < best.area)) best = { spot, crossings, area };
        }
      }
    }
    return best?.spot;
  }
}

function buildGrid(words: readonly GridWord[], order: readonly number[]): Grid {
  const grid = new Grid();
  const skipped: number[] = [];
  for (const word of order) {
    const { letters } = index(words, word);
    const spot = grid.placed.length === 0 ? { row: 0, col: 0, across: true } : grid.bestSpot(letters);
    if (spot === undefined) skipped.push(word);
    else grid.place(word, letters, spot);
  }
  // A word skipped early may cross one placed after it.
  for (const word of skipped) {
    const { letters } = index(words, word);
    const spot = grid.bestSpot(letters);
    if (spot !== undefined) grid.place(word, letters, spot);
  }
  return grid;
}

/** generate: the words that do not fit are in `unplaced`. */
export function generateCrossword(words: readonly GridWord[], seed: number): CrosswordLayout {
  const rng = createRng(seed);
  const longest = Math.max(0, ...words.map(({ letters }) => letters.length));
  let best: Grid | undefined;
  for (let tried = 0; words.length > 0 && tried < ORDERS_TRIED; tried++) {
    const order = rng.shuffle(words.map((_, word) => word));
    const first = order.findIndex((word) => index(words, word).letters.length === longest);
    const grid = buildGrid(words, [...order.slice(first, first + 1), ...order.slice(0, first), ...order.slice(first + 1)]);
    const { length } = grid.placed;
    if (best === undefined || length > best.placed.length || (length === best.placed.length && grid.area < best.area)) best = grid;
  }
  return toLayout(words, best, seed);
}

function toLayout(words: readonly GridWord[], grid: Grid | undefined, seed: number): CrosswordLayout {
  if (grid?.box === undefined) return { rows: 0, cols: 0, entries: [], unplaced: words.map(({ id }) => id), seed };
  const { minRow, maxRow, minCol, maxCol } = grid.box;
  const placed = grid.placed
    .map((spot) => ({ ...spot, row: spot.row - minRow, col: spot.col - minCol }))
    // Reading order, across before down at the same square.
    .sort((a, b) => a.row - b.row || a.col - b.col || Number(b.across) - Number(a.across));
  const entries: CrosswordEntry[] = [];
  for (const { word, row, col, across } of placed) {
    const last = entries.at(-1);
    const isSameSquare = last?.row === row && last.col === col;
    const number = isSameSquare ? last.number : (last?.number ?? 0) + 1;
    entries.push({ word_id: index(words, word).id, row, col, across, number });
  }
  const unplaced = words.flatMap(({ id }, at) => (placed.some(({ word }) => word === at) ? [] : [id]));
  return { rows: maxRow - minRow + 1, cols: maxCol - minCol + 1, entries, unplaced, seed };
}

/** One entry on the board. */
export interface BoardEntry {
  readonly wordId: string;
  /** The number of the clue. */
  readonly number: number;
  readonly across: boolean;
  /** Its squares, as positions in the board's solution. */
  readonly cells: readonly number[];
}

/** A crossword ready to play. */
export interface Board {
  readonly rows: number;
  readonly cols: number;
  /** By row; undefined for a black square. */
  readonly solution: readonly (string | undefined)[];
  /** In number order, across before down. */
  readonly entries: readonly BoardEntry[];
}

/** The letters on the board while it is played: undefined for a square without one. */
export type Typed = readonly (string | undefined)[];

/** Board::new: undefined when the layout does not match the words. */
export function createBoard(layout: CrosswordLayout, words: readonly WordItem[], language: WordLanguage): Board | undefined {
  const solution = crosswordSolution(layout, words, language);
  if (solution === undefined) return undefined;
  const { rows, cols } = layout;
  const entries: BoardEntry[] = [];
  for (const entry of layout.entries) {
    const word = words.find(({ id }) => id === entry.word_id);
    if (word === undefined) return undefined;
    const cells = crosswordPath(entry, gridLetters(word.text, language).length).map(([row, col]) => row * cols + col);
    entries.push({ wordId: entry.word_id, number: entry.number, across: entry.across, cells });
  }
  return { rows, cols, solution, entries };
}

/** Board::entries_at: the entries through a square. */
export function entriesAt({ entries }: Board, cell: number): { readonly across: number | undefined; readonly down: number | undefined } {
  const find = (across: boolean): number | undefined => {
    const at = entries.findIndex((entry) => entry.across === across && entry.cells.includes(cell));
    return at === -1 ? undefined : at;
  };
  return { across: find(true), down: find(false) };
}

/** Board::entry_at: the entry to select at a square; the direction matters only where two words cross. */
export function entryAt(board: Board, cell: number, prefersAcross: boolean): number | undefined {
  const { across, down } = entriesAt(board, cell);
  return prefersAcross ? (across ?? down) : (down ?? across);
}

/** Board::is_right */
export function isRight({ solution }: Board, cell: number, letter: string | undefined): boolean {
  const answer = solution[cell];
  return answer !== undefined && letter !== undefined && sameLetter(answer, letter);
}

/** Board::entry_is_right */
export function isEntryRight(board: Board, entry: number, typed: Typed): boolean {
  return board.entries[entry]?.cells.every((cell) => isRight(board, cell, typed[cell])) ?? false;
}

/** Board::is_full: every white square has a letter. */
export function isBoardFull({ solution }: Board, typed: Typed): boolean {
  return solution.every((answer, cell) => answer === undefined || typed[cell] !== undefined);
}

/** Board::wrong_cells */
export function wrongCells(board: Board, typed: Typed): number[] {
  return board.solution.flatMap((answer, cell) => (answer !== undefined && typed[cell] !== undefined && !isRight(board, cell, typed[cell]) ? [cell] : []));
}

/** Board::first_open_cell: the first empty or wrong square of an entry. */
export function firstOpenCell(board: Board, entry: number, typed: Typed): number | undefined {
  return board.entries[entry]?.cells.find((cell) => !isRight(board, cell, typed[cell]));
}
