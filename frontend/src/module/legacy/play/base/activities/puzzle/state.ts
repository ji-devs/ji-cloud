// Puzzle: pieces cut out of the slide's full picture, which go back to their places.
//
// Owns: entry/module/legacy/play/src/base/activities/puzzle/state.rs. One canvas shows everything; a second one, which
// never shows, tells which piece is under the pointer.
// show_hints and theme are read and count for nothing, as in the old web player.
// Consumers: puzzle.tsx, actions.ts. Cases: puzzle.test.tsx.
import type { Puzzle as RawPuzzle, PuzzleItem as RawPuzzleItem } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import type { Drag } from "../../../../../../lib/drag";
import type { ImageEffect } from "../../../../../../lib/image-effects";
import { MATRIX_IDENTITY, type Matrix4 } from "../../../../../../lib/math/mat4";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Pair } from "../../../../../../lib/stage";
import type { Base } from "../../state";
import { start } from "./actions";

export interface Puzzle {
  readonly base: Base;
  readonly raw: RawPuzzle;
  readonly phase: Mutable<InitPhase>;
  /** The slide's sound, or a piece's, plays; the end waits for it. */
  isAudioPlaying: boolean;
  readonly hasStarted: Mutable<boolean>;
  finishTimer: ReturnType<typeof setTimeout> | undefined;
}

export type InitPhase =
  | { readonly kind: "Loading" }
  /** The pieces move from their places to where the student finds them. */
  | { readonly kind: "Preview"; readonly game: PuzzleGame }
  | { readonly kind: "Playing"; readonly game: PuzzleGame };

export interface PuzzleGame {
  readonly puzzle: Puzzle;
  readonly picture: HTMLImageElement;
  readonly ctx: CanvasRenderingContext2D;
  /** Each piece still to place in the colour of its index. */
  readonly clickCtx: CanvasRenderingContext2D;
  readonly lockedItems: PuzzleItem[];
  readonly freeItems: PuzzleItem[];
  /** Into freeItems. */
  dragIndex: number | undefined;
}

export interface PuzzleItem {
  readonly raw: RawPuzzleItem;
  /** Where the piece starts; the identity is its place. The translation is a fraction of the stage. */
  readonly startMatrix: Matrix4;
  matrix: Matrix4;
  drag: Drag<undefined> | undefined;
  /** Whether the pointer went far enough for a move. */
  hasMoved: boolean;
  /** The way of the pointer so far in px, reversed. */
  movement: Pair;
}

export function createPuzzle(base: Base, raw: RawPuzzle): Puzzle {
  const state: Puzzle = { base, raw, phase: createMutable<InitPhase>({ kind: "Loading" }), isAudioPlaying: false, hasStarted: createMutable(false), finishTimer: undefined };
  base.startListeners.push(() => start(state));
  return state;
}

export function createGame(puzzle: Puzzle, canvas: HTMLCanvasElement, { imageElement }: ImageEffect): PuzzleGame {
  return {
    puzzle,
    picture: imageElement,
    ctx: unwrapJi(canvas.getContext("2d")),
    clickCtx: unwrapJi(document.createElement("canvas").getContext("2d")),
    lockedItems: [],
    freeItems: puzzle.raw.items.map((raw) => {
      const startMatrix = raw.hotspot.transform_matrix ?? MATRIX_IDENTITY;
      return { raw, startMatrix, matrix: startMatrix, drag: undefined, hasMoved: false, movement: [0, 0] };
    }),
    dragIndex: undefined,
  };
}
