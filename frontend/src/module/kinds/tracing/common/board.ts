// The ink as the board reads it: a color id and flat `x, y, off` triples.
//
// Owns: BoardInk of _common/src/board.rs. Consumers: components/tracing-board.tsx, play/base/game. Cases: items.test.ts.
import { roundF32 } from "./path-writer";
import type { InkSegment } from "./scoring";

export interface BoardInk {
  readonly color: number;
  /** x, y, off (0 or 1), x, y, off, … rounded to one decimal */
  readonly points: readonly number[];
}

const toDecimal = (value: number): number => Math.fround(roundF32(Math.fround(value * 10)) / 10);

export function boardInk(segments: readonly InkSegment[]): BoardInk[] {
  return segments.map(({ color, points }) => ({ color, points: points.flatMap(({ p, off }) => [toDecimal(p.x), toDecimal(p.y), off ? 1 : 0]) }));
}
