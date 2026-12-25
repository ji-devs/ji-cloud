// The colors of tracing.
//
// Owns: elements/src/module/tracing/types.ts. Consumers: the board, the color and cursor pickers. Cases: items.test.ts.
const STR_BLUE = "Blue";
const STR_GREEN = "Green";
const STR_PURPLE = "Purple";
const STR_PINK = "Pink";
const STR_BROWN = "Brown";
const STR_BLACK = "Black";
const STR_GOLD = "Glitter gold";

export interface PencilColor {
  readonly id: number;
  readonly label: string;
  readonly hex: string;
}

const BLUE: PencilColor = { id: 0, label: STR_BLUE, hex: "#2565d5" };

/** Pencil colors; the place of each is its id. No orange: orange means off track. */
export const PENCIL_COLORS: readonly PencilColor[] = [
  BLUE,
  { id: 1, label: STR_GREEN, hex: "#1f9d55" },
  { id: 2, label: STR_PURPLE, hex: "#7c3aed" },
  { id: 3, label: STR_PINK, hex: "#db2777" },
  { id: 4, label: STR_BROWN, hex: "#8a4b2a" },
  { id: 5, label: STR_BLACK, hex: "#272727" },
  { id: 6, label: STR_GOLD, hex: "#e0aa1a" },
];

export const GLITTER_GOLD = 6;
export const GOLD_STOPS = ["#a87a0b", "#f5c518", "#fff1a8", "#e0aa1a", "#9c6f08"] as const;

export function colorHex(id: number): string {
  return (PENCIL_COLORS[id] ?? BLUE).hex;
}

export const LANE_FILL = "#f3f8fe";
export const LANE_BORDER = "#5662a3";
export const CENTERLINE = "#89b3ff";
export const BADGE = "#2565d5";
export const START_RING = "#f5ba2b";
export const TOLERANCE_BAND = "#ffe1a7";
export const OFF_TRACK = "#ff6639";
