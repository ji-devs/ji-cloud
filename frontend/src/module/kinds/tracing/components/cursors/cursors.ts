// The cursors of the tracing player: their order, names, and the point each one draws with.
//
// Owns: elements/src/module/tracing/cursors/index.ts; the drawings are in cursor-art.tsx.
// Consumers: the board, the cursor picker, the score card, play/base/game. Cases: ../tracing-board.test.tsx.
const STR_PENCIL = "Pencil";
const STR_WAND = "Magic wand";
const STR_SNAKE = "Snake";
const STR_ELEPHANT = "Elephant";
const STR_SNAIL = "Snail";
const STR_PAINTBRUSH = "Paintbrush";

export type CursorKind = "pencil" | "wand" | "snake" | "elephant" | "snail" | "paintbrush";

export interface Cursor {
  /** The drawing point in the 96 × 96 box. */
  readonly point: readonly [x: number, y: number];
  readonly label: string;
}

export const CURSOR_SIZE = 96;

export const CURSORS: Readonly<Record<CursorKind, Cursor>> = {
  pencil: { point: [6, 90], label: STR_PENCIL },
  wand: { point: [24, 24], label: STR_WAND },
  snake: { point: [4, 60], label: STR_SNAKE },
  elephant: { point: [8, 88], label: STR_ELEPHANT },
  snail: { point: [6, 82], label: STR_SNAIL },
  paintbrush: { point: [6, 90], label: STR_PAINTBRUSH },
};

/** The first is always there; the others can be locked. */
export const CURSOR_ORDER: readonly CursorKind[] = ["pencil", "wand", "snake", "elephant", "snail", "paintbrush"];
