import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestBase, crosswordOf, gameOf, type PlayOptions } from "../testing";
import { endAttempt } from "./actions";
import { canCheck, canHint, checkAnswers, crosswordHint, pressKey, selectEntry, tapSquare } from "./crossword";
import type { CrosswordState, Game } from "./state";
import { squares } from "./view-model";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function start(settings: PlayOptions["settings"] = {}, language: PlayOptions["language"] = "English"): { game: Game; play: CrosswordState } {
  const game = gameOf(createTestBase({ mode: "Crossword", language, settings }));
  return { game, play: crosswordOf(game) };
}

const cellsOf = (play: CrosswordState, entry: number): readonly number[] => play.board.entries[entry]?.cells ?? [];

/** Types the solution of an entry. */
function type(game: Game, play: CrosswordState, entry: number): void {
  selectEntry(game, play, entry);
  for (const cell of cellsOf(play, entry)) {
    play.cell.set(cell);
    pressKey(game, play, play.board.solution[cell] ?? "");
  }
}

it("typing moves on, Backspace first empties the square and then goes back", () => {
  const { game, play } = start();
  const [first, second] = cellsOf(play, 0);
  expect([play.entry.get(), play.cell.get()]).toEqual([0, first]);
  pressKey(game, play, "x");
  expect([play.typed.get()[first ?? -1], play.cell.get()]).toEqual(["X", second]);
  pressKey(game, play, "Backspace");
  expect([play.typed.get()[first ?? -1], play.cell.get()]).toEqual([undefined, first]);
  pressKey(game, play, "1");
  expect(play.cell.get()).toBe(first);
});

it("a second tap on a crossing square switches between Across and Down", () => {
  const { game, play } = start();
  const crossing = play.board.solution.findIndex((_, cell) => play.board.entries.filter(({ cells }) => cells.includes(cell)).length === 2);
  tapSquare(game, play, crossing);
  const first = play.entry.get();
  tapSquare(game, play, crossing);
  expect(play.entry.get()).not.toBe(first);
  tapSquare(game, play, crossing);
  expect(play.entry.get()).toBe(first);
  tapSquare(game, play, play.board.solution.indexOf(undefined));
  expect(play.cell.get()).toBe(crossing);
});

it("as they type: a right word locks at once, and the last one ends the attempt", () => {
  const { game, play } = start({ check_answers: "AsTheyType" });
  type(game, play, 0);
  expect(game.found.get()).toEqual([play.board.entries[0]?.wordId]);
  expect(cellsOf(play, 0).every((cell) => play.locked.get()[cell])).toBe(true);
  pressKey(game, play, "Backspace");
  expect(cellsOf(play, 0).every((cell) => play.typed.get()[cell] !== undefined)).toBe(true);
  for (const entry of play.board.entries.keys()) type(game, play, entry);
  expect(game.phase.get()).toMatchObject({ kind: "Score", info: { score: 100, found: 8 } });
});

it("at the end: Check needs a full grid, marks the wrong letters and locks the right words", () => {
  const { game, play } = start({ check_answers: "AtTheEnd" });
  type(game, play, 0);
  expect([game.found.get(), canCheck(play)]).toEqual([[], false]);
  for (const entry of play.board.entries.keys()) type(game, play, entry);
  expect(canCheck(play)).toBe(true);
  const last = play.board.entries.length - 1;
  const alone = cellsOf(play, last).find((cell) => play.board.entries.filter(({ cells }) => cells.includes(cell)).length === 1) ?? -1;
  play.cell.set(alone);
  pressKey(game, play, "Q");
  checkAnswers(game, play);
  expect(play.wrong.get()).toEqual([alone]);
  expect(game.found.get()).toHaveLength(last);
  // One toast for them all.
  expect(game.toast.get()?.word.split(", ")).toHaveLength(last);
  const shown = squares(game.base, play.board, { typed: play.typed.get(), locked: play.locked.get(), wrong: play.wrong.get(), found: game.found.get() });
  expect(shown[alone]).toMatchObject({ mark: "wrong", letter: "Q" });
  expect(shown[cellsOf(play, 0)[0] ?? -1]).toMatchObject({ state: "locked", color: "#2565d5" });
});

it("Finish checks first, so right words count", () => {
  const { game, play } = start({ check_answers: "AtTheEnd" });
  type(game, play, 2);
  endAttempt(game);
  expect(game.phase.get()).toMatchObject({ kind: "Score", info: { found: 1 } });
});

it("hints fill the selected word and solve it", () => {
  const { game, play } = start({ check_answers: "AtTheEnd" });
  const cells = cellsOf(play, 2);
  selectEntry(game, play, 2);
  crosswordHint(game, play);
  const shown = squares(game.base, play.board, { typed: play.typed.get(), locked: play.locked.get(), wrong: play.wrong.get(), found: game.found.get() });
  expect(shown[cells[0] ?? -1]?.mark).toBe("hinted");
  for (const _ of cells.slice(1)) crosswordHint(game, play);
  expect([game.hints, game.hinted.length, game.found.get().length, canHint(game, play)]).toEqual([cells.length, 1, 1, false]);
  crosswordHint(game, play);
  expect(game.hints).toBe(cells.length);
});

it("the tiles hold the letters of the word and two more", () => {
  const { game, play } = start();
  selectEntry(game, play, 3);
  const letters = cellsOf(play, 3).map((cell) => play.board.solution[cell]);
  expect(play.tiles.get()).toHaveLength(letters.length + 2);
  expect(play.tiles.get()).toEqual(expect.arrayContaining(letters));
  const before = play.tiles.get();
  type(game, play, 0);
  selectEntry(game, play, 3);
  expect(play.tiles.get()).toEqual(before);
});

it("arrows go over black squares and select the word of their direction", () => {
  const { game, play } = start();
  const across = play.board.entries.findIndex((entry) => entry.across);
  const [first, second] = cellsOf(play, across);
  tapSquare(game, play, first ?? -1);
  pressKey(game, play, "ArrowRight");
  expect([play.cell.get(), play.entry.get()]).toEqual([second, across]);
});
