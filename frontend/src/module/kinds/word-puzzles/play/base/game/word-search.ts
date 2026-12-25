// Word search play: the selection by drag or keyboard, and the hint.
//
// Owns: entry/module/word-puzzles/play/src/base/game/word_search.rs. Consumers: game.tsx.
// Cases: word-search.test.ts.
import { HINT_FLASH_MS } from "../../../config";
import { createRng } from "../../../../../systems/word-puzzles/rng";
import { matchWord, selectionCells, snapDirections, snapSelection, startSelection, type GridCell, type Selection } from "../../../common/selection";
import { markHint, wordFound } from "./actions";
import { isPlaying, type Game, type WordSearchState } from "./state";

const U32_MAX = 0xffff_ffff;

/**
 * Legacy behavior: entry/module/word-puzzles/play/src/base/game/word_search.rs:12-16 (PB-Q-word-puzzles-30): the grid takes a
 * selection before the play has started, with the clock at 0.
 */
export function cellDown(game: Game, { selection }: WordSearchState, [row, col]: GridCell): void {
  if (isPlaying(game)) selection.set(startSelection(row, col));
}

export function cellMove({ base }: Game, { selection, layout }: WordSearchState, to: GridCell): void {
  const current = selection.get();
  if (current === undefined) return;
  const next = snapSelection([current.row, current.col], to, snapDirections(base.settings.directions), layout.size);
  if (!isSame(current, next)) selection.set(next);
}

const isSame = (a: Selection, b: Selection): boolean => a.row === b.row && a.col === b.col && a.dir === b.dir && a.length === b.length;

/** Highlights the cells that were selected, not the stored placement: the same letters elsewhere count too. */
export function cellUp(game: Game, play: WordSearchState, cell: GridCell): void {
  cellMove(game, play, cell);
  const selection = play.selection.replace(undefined);
  if (selection === undefined || !isPlaying(game)) return;
  const { words, language } = game.base;
  const id = matchWord(selection, play.layout, words, game.found.get(), language);
  if (id === undefined) return;
  play.foundCells.update((cells) => [...cells, selectionCells(selection)]);
  wordFound(game, id);
}

/** Flashes the first letter of a random word that was not found yet. */
export function wordSearchHint(game: Game, { layout, flash }: WordSearchState): void {
  if (!isPlaying(game)) return;
  const found = game.found.get();
  const seed = Math.floor(game.base.random.next() * U32_MAX);
  const placement = createRng(seed).choose(layout.placements.filter(({ word_id }) => !found.includes(word_id)));
  if (placement === undefined) return;
  markHint(game, placement.word_id);
  flash.set([placement.row, placement.col]);
  clearTimeout(game.flashTimer);
  game.flashTimer = setTimeout(() => flash.set(undefined), HINT_FLASH_MS);
}
