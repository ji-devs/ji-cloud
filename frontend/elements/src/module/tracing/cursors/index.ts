/// <reference path="./svg.d.ts" />
// Cursor art for the tracing player. Each cursor is an SVG file (viewBox 0 0 96 96) so a
// designer can replace it; its drawing point, in the same 96-unit space, is recorded here.
import pencil from "./pencil.svg";
import wand from "./wand.svg";
import snake from "./snake.svg";
import elephant from "./elephant.svg";
import snail from "./snail.svg";
import paintbrush from "./paintbrush.svg";

const STR_PENCIL = "Pencil";
const STR_WAND = "Magic wand";
const STR_SNAKE = "Snake";
const STR_ELEPHANT = "Elephant";
const STR_SNAIL = "Snail";
const STR_PAINTBRUSH = "Paintbrush";

export type CursorKind = "pencil" | "wand" | "snake" | "elephant" | "snail" | "paintbrush";

export interface CursorArt {
    markup: string;
    /** drawing point in the SVG's 96 × 96 space */
    point: [number, number];
    label: string;
}

export const CURSOR_SIZE = 96;

export const CURSORS: Record<CursorKind, CursorArt> = {
    pencil: { markup: pencil, point: [6, 90], label: STR_PENCIL },
    wand: { markup: wand, point: [24, 24], label: STR_WAND },
    snake: { markup: snake, point: [4, 60], label: STR_SNAKE },
    elephant: { markup: elephant, point: [8, 88], label: STR_ELEPHANT },
    snail: { markup: snail, point: [6, 82], label: STR_SNAIL },
    paintbrush: { markup: paintbrush, point: [6, 90], label: STR_PAINTBRUSH },
};

export const CURSOR_ORDER: CursorKind[] = ["pencil", "wand", "snake", "elephant", "snail", "paintbrush"];

/** The inner markup of a cursor SVG (without the outer <svg> element). */
export function cursorInner(kind: CursorKind): string {
    const markup = (CURSORS[kind] || CURSORS.pencil).markup;
    return markup.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
}
