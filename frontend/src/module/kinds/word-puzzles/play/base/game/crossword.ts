// Crossword play: selecting squares and words, typing, checking and the hint.
//
// Owns: entry/module/word-puzzles/play/src/base/game/crossword.rs. Consumers: game.tsx, ./actions.ts, ./state.ts.
// Cases: crossword.test.ts.
import { gridLetters } from "../../../../../../lib/module-body/word-puzzles/validation";
import { letterTiles, normalizeKey } from "../../../../../systems/word-puzzles/alphabet";
import { entriesAt, entryAt, firstOpenCell, isBoardFull, isEntryRight, wrongCells, type Board } from "../../../../../systems/word-puzzles/crossword";
import { wordById } from "../state";
import { markHint, wordsFound } from "./actions";
import { isPlaying, type CrosswordState, type Game } from "./state";

/** Spreads the entries' numbers over the seeds of their tiles. */
const TILE_SEED_MIX = 0x9e37_79b9;

/** A clue was clicked: its first open square becomes active. */
export function selectEntry(game: Game, play: CrosswordState, entry: number): void {
  const { board, typed } = play;
  const selected = board.entries[entry];
  if (selected === undefined) return;
  play.entry.setNeq(entry);
  play.cell.setNeq(firstOpenCell(board, entry, typed.get()) ?? selected.cells[0] ?? 0);
  refreshTiles(game, play);
}

/** A square was tapped: it and its word are selected; a second tap switches between Across and Down. */
export function tapSquare(game: Game, play: CrosswordState, square: number): void {
  const { board, cell } = play;
  if (board.solution[square] === undefined) return;
  const current = play.entry.get();
  const selected = board.entries[current];
  const across = selected?.across ?? true;
  let entry: number | undefined;
  if (cell.get() === square) entry = entryAt(board, square, !across);
  else entry = selected?.cells.includes(square) === true ? current : entryAt(board, square, across);
  cell.setNeq(square);
  if (entry !== undefined) play.entry.setNeq(entry);
  refreshTiles(game, play);
}

/** The letters of the selected word, shuffled, and two decoys; the same each time the word is selected. */
export function refreshTiles({ base }: Game, { board, entry, tiles }: CrosswordState): void {
  const at = entry.get();
  const selected = board.entries[at];
  if (selected === undefined) return;
  const letters = gridLetters(wordById(base, selected.wordId)?.text ?? "", base.language);
  tiles.set(letterTiles(letters, base.language, Math.imul(at + 1, TILE_SEED_MIX) >>> 0));
}

const isLocked = ({ locked }: CrosswordState, cell: number): boolean => locked.get()[cell] ?? false;

/** The next or previous square of the selected word that is not locked. */
function stepInEntry(play: CrosswordState, from: number, step: "forward" | "back"): number | undefined {
  const cells = play.board.entries[play.entry.get()]?.cells ?? [];
  const at = cells.indexOf(from);
  if (at === -1) return undefined;
  const candidates = step === "forward" ? cells.slice(at + 1) : cells.slice(0, at).toReversed();
  return candidates.find((cell) => !isLocked(play, cell));
}

function setLetter({ typed, wrong }: CrosswordState, cell: number, letter: string | undefined): void {
  typed.update((letters) => letters.with(cell, letter));
  wrong.update((cells) => cells.filter((other) => other !== cell));
}

const ARROWS: Readonly<Record<string, readonly [row: number, col: number]>> = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
};

/** A key of the on-screen keyboard, a letter tile or the physical keyboard. */
export function pressKey(game: Game, play: CrosswordState, key: string): void {
  if (!isPlaying(game)) return;
  const arrow = ARROWS[key];
  if (key === "Backspace") eraseLetter(play);
  else if (arrow !== undefined) moveBy(game, play, arrow);
  else {
    const letter = normalizeKey(key, game.base.language);
    if (letter !== undefined) typeLetter(game, play, letter);
  }
}

function eraseLetter(play: CrosswordState): void {
  const cell = play.cell.get();
  const target = play.typed.get()[cell] !== undefined && !isLocked(play, cell) ? cell : stepInEntry(play, cell, "back");
  if (target === undefined) return;
  setLetter(play, target, undefined);
  play.cell.setNeq(target);
}

/** To the next white square in that direction, over black ones. */
function moveBy(game: Game, play: CrosswordState, [dr, dc]: readonly [number, number]): void {
  const { rows, cols, solution } = play.board;
  const cell = play.cell.get();
  let row = Math.floor(cell / cols) + dr;
  let col = (cell % cols) + dc;
  while (row >= 0 && col >= 0 && row < rows && col < cols && solution[row * cols + col] === undefined) {
    row += dr;
    col += dc;
  }
  if (row < 0 || col < 0 || row >= rows || col >= cols) return;
  const square = row * cols + col;
  play.cell.setNeq(square);
  const entry = entryAt(play.board, square, dr === 0);
  if (entry !== undefined) play.entry.setNeq(entry);
  refreshTiles(game, play);
}

/** A locked square keeps its letter; the next square becomes active all the same. */
function typeLetter(game: Game, play: CrosswordState, letter: string): void {
  const cell = play.cell.get();
  if (!isLocked(play, cell)) setLetter(play, cell, letter);
  const next = stepInEntry(play, cell, "forward");
  if (next !== undefined) play.cell.setNeq(next);
  if (game.base.settings.check_answers === "AsTheyType") solveEntriesAt(game, play, cell);
}

/** Locks and counts every entry through the square that is right now. */
function solveEntriesAt(game: Game, play: CrosswordState, cell: number): void {
  const { across, down } = entriesAt(play.board, cell);
  solveRight(game, play, [across, down].filter((entry) => entry !== undefined));
}

/** Locks and counts those of the entries that are right. */
function solveRight(game: Game, play: CrosswordState, entries: readonly number[]): void {
  const right = entries.filter((entry) => isEntryRight(play.board, entry, play.typed.get()));
  const solved = right.flatMap((entry) => play.board.entries[entry] ?? []).filter(({ wordId }) => !game.found.get().includes(wordId));
  for (const entry of solved) lock(play, entry);
  wordsFound(game, solved.map(({ wordId }) => wordId));
}

function lock({ board, typed, locked }: CrosswordState, solved: Board["entries"][number]): void {
  locked.update((squares) => squares.map((isSquareLocked, cell) => isSquareLocked || solved.cells.includes(cell)));
  // The word as it is written, with its Hebrew final forms.
  typed.update((letters) => letters.map((letter, cell) => (solved.cells.includes(cell) ? board.solution[cell] : letter)));
}

/** Check: the wrong letters are marked; the right words are locked and count as solved. */
export function checkAnswers(game: Game, play: CrosswordState): void {
  const { board, typed, locked, wrong } = play;
  const isSquareLocked = locked.get();
  wrong.set(wrongCells(board, typed.get()).filter((cell) => isSquareLocked[cell] !== true));
  solveRight(game, play, [...board.entries.keys()]);
}

/** can_check: every square has a letter. */
export const canCheck = ({ board, typed }: CrosswordState): boolean => isBoardFull(board, typed.get());

/** crossword_hint_available: the selected word is not right yet. */
export function canHint({ base, found }: Game, { board, entry, typed }: CrosswordState): boolean {
  return found.get().length < base.total && !isEntryRight(board, entry.get(), typed.get());
}

/** Fills the first empty or wrong square of the selected word and locks it. */
export function crosswordHint(game: Game, play: CrosswordState): void {
  const { board, typed, locked } = play;
  if (!isPlaying(game) || !canHint(game, play)) return;
  const entry = play.entry.get();
  const selected = board.entries[entry];
  const cell = firstOpenCell(board, entry, typed.get());
  if (selected === undefined || cell === undefined) return;
  markHint(game, selected.wordId);
  setLetter(play, cell, board.solution[cell]);
  locked.update((squares) => squares.with(cell, true));
  const next = stepInEntry(play, cell, "forward");
  if (next !== undefined) play.cell.setNeq(next);
  if (game.base.settings.check_answers === "AsTheyType") solveEntriesAt(game, play, cell);
  else solveRight(game, play, [entry]);
}
