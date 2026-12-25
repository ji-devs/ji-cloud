// The grid of the Memory board: how many columns, and which card opens a short last row.
//
// Owns: the class rules of elements/src/module/memory/play/main.ts:28-109.
// Consumers: game.tsx. Cases: ../../base.test.tsx.

/** cols-3 to cols-7. */
export function gridColumns(cardCount: number): 3 | 4 | 5 | 6 | 7 {
  if (cardCount === 6) return 3;
  if (cardCount < 17) return 4;
  if (cardCount < 21) return 5;
  if (cardCount < 25) return 6;
  return 7;
}

/** The place (from 0) of the card that starts in the second column, which centres the last row. */
const LAST_ROW_START: Readonly<Record<number, number>> = { 10: 8, 14: 12, 18: 15, 22: 18, 26: 21 };

export function lastRowStart(cardCount: number): number | undefined {
  return LAST_ROW_START[cardCount];
}

/** The element's class names, which data-grid shows. */
export function gridNames(cardCount: number): string {
  const columns = `cols-${gridColumns(cardCount)}`;
  return lastRowStart(cardCount) === undefined ? columns : `${columns} last-${cardCount}`;
}
