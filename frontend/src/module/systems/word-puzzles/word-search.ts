// The word search generator.
//
// Owns: entry/module/word-puzzles/_common/src/word_search.rs. The same words, settings and seed give the grid the Rust gave:
// the longest words first, each in a random allowed direction with ATTEMPTS_PER_WORD tries, RETRIES_PER_SIZE grids per size.
// Consumers: module/kinds/word-puzzles, pages/kids/studio. Cases: word-puzzles.test.ts.
import type { Direction, Directions, GridSize, Placement, WordItem, WordLanguage, WordSearchLayout } from "../../../contract/index";
import { DIRECTION_DELTA, MAX_GRID_SIZE, MIN_GRID_SIZE } from "../../../lib/module-body/word-puzzles";
import { gridLetters } from "../../../lib/module-body/word-puzzles/validation";
import { fillerLetters } from "./alphabet";
import { allowedDirections } from "../../../lib/module-body/word-puzzles/domain";
import { createRng, type Rng } from "./rng";

export const ATTEMPTS_PER_WORD = 200;
const RETRIES_PER_SIZE = 8;
/** Mixes the retry into the seed. */
const RETRY_MIX = 0x9e37_79b9;

/** A word to place: its id and grid letters. */
export interface GridWord {
  readonly id: string;
  readonly letters: readonly string[];
}

/** GridWord::from_items */
export function gridWords(words: readonly WordItem[], language: WordLanguage): GridWord[] {
  return words.map(({ id, text }) => ({ id, letters: gridLetters(text, language) }));
}

/** auto_size */
export function autoSize(words: readonly GridWord[]): number {
  const lengths = words.map(({ letters }) => letters.length);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return Math.min(Math.max(MIN_GRID_SIZE, Math.max(0, ...lengths) + 2, Math.ceil(Math.sqrt(total * 2.2))), MAX_GRID_SIZE);
}

/** The sizes to try, smallest first. */
function sizesToTry(words: readonly GridWord[], gridSize: GridSize): number[] {
  if (gridSize === "Auto") {
    const first = autoSize(words);
    return Array.from({ length: MAX_GRID_SIZE - first + 1 }, (_, i) => first + i);
  }
  const size = Math.min(Math.max(gridSize.Fixed, MIN_GRID_SIZE), MAX_GRID_SIZE);
  return [size, ...[10, 12, MAX_GRID_SIZE].filter((larger) => larger > size)];
}

/** generate: undefined when there are no words, or when they do not fit the largest grid. */
export function generateWordSearch(
  words: readonly GridWord[],
  gridSize: GridSize,
  directions: Directions,
  language: WordLanguage,
  seed: number,
): WordSearchLayout | undefined {
  if (words.length === 0 || words.some(({ letters }) => letters.length === 0)) return undefined;
  const allowed = allowedDirections(directions);
  const filler = fillerLetters(language);
  for (const size of sizesToTry(words, gridSize)) {
    for (let retry = 0; retry < RETRIES_PER_SIZE; retry++) {
      const rng = createRng((seed ^ Math.imul(retry, RETRY_MIX) ^ (size << 24)) >>> 0);
      const placed = tryPlace(words, size, allowed, rng);
      if (placed === undefined) continue;
      const cells = placed.cells.map((cell) => cell ?? rng.choose(filler) ?? "");
      return { size, cells, placements: placed.placements, seed, grid_size: gridSize };
    }
  }
  return undefined;
}

/** was_enlarged: the grid is larger than the fixed size the teacher picked. */
export const wasEnlarged = ({ size, grid_size }: WordSearchLayout): boolean => grid_size !== "Auto" && size > grid_size.Fixed;

/** The first and last start, on one axis, that keep a word of `length` letters inside the grid. */
function starts(step: number, length: number, size: number): readonly [first: number, last: number] {
  if (step === 1) return [0, size - length];
  return step === -1 ? [length - 1, size - 1] : [0, size - 1];
}

function tryPlace(words: readonly GridWord[], size: number, directions: readonly Direction[], rng: Rng) {
  const cells: (string | undefined)[] = Array.from({ length: size * size }, () => undefined);
  const placements: Placement[] = [];
  const longestFirst = [...words].sort((a, b) => b.letters.length - a.letters.length);
  for (const { id, letters } of longestFirst) {
    if (letters.length > size) return undefined;
    const placement = placeWord(id, letters, cells, size, directions, rng);
    if (placement === undefined) return undefined;
    placements.push(placement);
  }
  const listed = ({ word_id }: Placement): number => words.findIndex(({ id }) => id === word_id);
  return { cells, placements: placements.sort((a, b) => listed(a) - listed(b)) };
}

function placeWord(
  id: string,
  letters: readonly string[],
  cells: (string | undefined)[],
  size: number,
  directions: readonly Direction[],
  rng: Rng,
): Placement | undefined {
  for (let attempt = 0; attempt < ATTEMPTS_PER_WORD; attempt++) {
    const dir = rng.choose(directions);
    if (dir === undefined) return undefined;
    const [dr, dc] = DIRECTION_DELTA[dir];
    const [firstRow, lastRow] = starts(dr, letters.length, size);
    const [firstCol, lastCol] = starts(dc, letters.length, size);
    const row = firstRow + rng.index(lastRow - firstRow + 1);
    const col = firstCol + rng.index(lastCol - firstCol + 1);
    const path = letters.map((letter, i) => ({ letter, at: (row + dr * i) * size + col + dc * i }));
    const fits = path.every(({ letter, at }) => cells[at] === undefined || cells[at] === letter);
    // A word that lies on other words' letters only would be found twice.
    if (!fits || !path.some(({ at }) => cells[at] === undefined)) continue;
    for (const { letter, at } of path) cells[at] = letter;
    return { word_id: id, row, col, dir };
  }
  return undefined;
}
