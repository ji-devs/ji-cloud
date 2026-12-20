// Shared types and colors for the tracing elements.

const STR_BLUE = "Blue";
const STR_GREEN = "Green";
const STR_PURPLE = "Purple";
const STR_PINK = "Pink";
const STR_BROWN = "Brown";
const STR_BLACK = "Black";
const STR_GOLD = "Glitter gold";

/** Pencil colors, indexed by the color id the Rust state uses. No orange: orange means off-track. */
export const PENCIL_COLORS: { id: number; label: string; hex: string }[] = [
    { id: 0, label: STR_BLUE, hex: "#2565d5" },
    { id: 1, label: STR_GREEN, hex: "#1f9d55" },
    { id: 2, label: STR_PURPLE, hex: "#7c3aed" },
    { id: 3, label: STR_PINK, hex: "#db2777" },
    { id: 4, label: STR_BROWN, hex: "#8a4b2a" },
    { id: 5, label: STR_BLACK, hex: "#272727" },
    { id: 6, label: STR_GOLD, hex: "#e0aa1a" },
];

export const GLITTER_GOLD = 6;

export const GOLD_STOPS = ["#a87a0b", "#f5c518", "#fff1a8", "#e0aa1a", "#9c6f08"];

export function colorHex(id: number): string {
    return (PENCIL_COLORS[id] || PENCIL_COLORS[0]).hex;
}

/** A run of line in one color. `points` is flat: x, y, off (0 or 1), x, y, off, … */
export interface InkSegment {
    color: number;
    points: number[];
}

export interface Point {
    x: number;
    y: number;
}

/** Tokens from the design. */
export const LANE_FILL = "#f3f8fe";
export const LANE_BORDER = "#5662a3";
export const CENTERLINE = "#89b3ff";
export const BADGE = "#2565d5";
export const START_RING = "#f5ba2b";
export const TOLERANCE_BAND = "#ffe1a7";
export const OFF_TRACK = "#ff6639";

export function prefersReducedMotion(): boolean {
    return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
