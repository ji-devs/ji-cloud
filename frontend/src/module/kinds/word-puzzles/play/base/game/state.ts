// One attempt at the puzzle.
//
// Owns: entry/module/word-puzzles/play/src/base/game/state.rs. Consumers: ./actions.ts, ./word-search.ts, ./crossword.ts,
// ./game.tsx, ../state.ts. Cases: word-search.test.ts, crossword.test.ts.
import type { WordSearchLayout } from "../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { WordColor } from "../../../common/colors";
import type { Board } from "../../../../../systems/word-puzzles/crossword";
import type { GridCell, Selection } from "../../../common/selection";
import { canPlay, type Base, type Puzzle } from "../state";
import { refreshTiles } from "./crossword";

export interface ScoreInfo {
  readonly score: number;
  readonly stars: number;
  readonly found: number;
  readonly hints: number;
  readonly seconds: number;
  readonly isBest: boolean;
  readonly best: number;
}

export type Phase = { readonly kind: "Playing" } | { readonly kind: "WellDone" } | { readonly kind: "Score"; readonly info: ScoreInfo };

export interface Toast {
  readonly word: string;
  readonly color: WordColor;
  readonly playsSound: boolean;
}

export interface WordSearchState {
  readonly kind: "WordSearch";
  readonly layout: WordSearchLayout;
  /** The drag or keyboard selection in progress. */
  readonly selection: Mutable<Selection | undefined>;
  /** The cells of each found word as they were selected, in the order found. */
  readonly foundCells: Mutable<readonly (readonly GridCell[])[]>;
  /** The cell a hint flashes. */
  readonly flash: Mutable<GridCell | undefined>;
}

export interface CrosswordState {
  readonly kind: "Crossword";
  readonly board: Board;
  /** By square; undefined for an empty or black one. */
  readonly typed: Mutable<readonly (string | undefined)[]>;
  /** The squares that do not change any more: solved words, and hinted letters, which look different. */
  readonly locked: Mutable<readonly boolean[]>;
  /** The squares shown as wrong after a check. */
  readonly wrong: Mutable<readonly number[]>;
  /** The selected entry. */
  readonly entry: Mutable<number>;
  /** The active square. */
  readonly cell: Mutable<number>;
  /** Gives the keyboard to the grid, once it is shown. */
  focusGrid: () => void;
  /** The letter tiles of the selected entry. */
  readonly tiles: Mutable<readonly string[]>;
}

type Timeout = ReturnType<typeof setTimeout>;

export interface Game {
  readonly base: Base;
  readonly play: WordSearchState | CrosswordState;
  /** The ids of the found or solved words; their colors follow this order. */
  readonly found: Mutable<readonly string[]>;
  hints: number;
  /** The words a hint was used on. */
  readonly hinted: string[];
  /** Seconds since the attempt started. */
  readonly elapsed: Mutable<number>;
  isStarted: boolean;
  /** Keeps the check at the end from ending the attempt again. */
  isEnding: boolean;
  readonly phase: Mutable<Phase>;
  readonly toast: Mutable<Toast | undefined>;
  /** What a screen reader hears. */
  readonly status: Mutable<string>;
  readonly showsTip: Mutable<boolean>;
  clock: ReturnType<typeof setInterval> | undefined;
  toastTimer: Timeout | undefined;
  flashTimer: Timeout | undefined;
}

function createPlay(puzzle: Puzzle): WordSearchState | CrosswordState {
  if (puzzle.mode === "WordSearch") {
    return {
      kind: "WordSearch",
      layout: puzzle.layout,
      selection: createMutable<Selection | undefined>(undefined),
      foundCells: createMutable<readonly (readonly GridCell[])[]>([]),
      flash: createMutable<GridCell | undefined>(undefined),
    };
  }
  const { board } = puzzle;
  return {
    kind: "Crossword",
    board,
    typed: createMutable<readonly (string | undefined)[]>(board.solution.map(() => undefined)),
    locked: createMutable<readonly boolean[]>(board.solution.map(() => false)),
    wrong: createMutable<readonly number[]>([]),
    entry: createMutable(0),
    cell: createMutable(board.entries[0]?.cells[0] ?? 0),
    focusGrid: () => undefined,
    tiles: createMutable<readonly string[]>([]),
  };
}

/** Game::new */
export function createGame(base: Base, puzzle: Puzzle): Game {
  const game: Game = {
    base,
    play: createPlay(puzzle),
    found: createMutable<readonly string[]>([]),
    hints: 0,
    hinted: [],
    elapsed: createMutable(0),
    isStarted: false,
    isEnding: false,
    phase: createMutable<Phase>({ kind: "Playing" }),
    toast: createMutable<Toast | undefined>(undefined),
    status: createMutable(""),
    showsTip: createMutable(puzzle.mode === "WordSearch" && base.isFirstPlay),
    clock: undefined,
    toastTimer: undefined,
    flashTimer: undefined,
  };
  if (game.play.kind === "Crossword") refreshTiles(game, game.play);
  return game;
}

/** The attempt is on, and the instructions are out of the way. */
export const isPlaying = ({ base, phase }: Game): boolean => phase.get().kind === "Playing" && canPlay(base, base.playPhase.get());
