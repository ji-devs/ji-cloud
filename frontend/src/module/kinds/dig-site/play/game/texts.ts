// What the dig says to the student.
//
// Consumers: ./state.ts, ../view. Cases: ../player.test.tsx.
import type { Tool } from "../../common/models";

export const STR_KEEP_DIGGING = "Keep digging!";
export const STR_FOUND = "You found something! Take the brush and clean it.";
export const STR_RUB = "Hold the brush down, and rub until it’s clean!";
export const STR_EMPTY = "Oh no, nothing here. Try another square.";
export const STR_ALREADY_DUG = "You already dug here. Try another square.";
export const STR_USE_BRUSH = "Careful! Use the brush now, so the piece doesn’t break.";
export const STR_TOO_HARD = "The soil is too hard for the brush. Use the pick or shovel first.";
export const STR_ONE_MORE: Readonly<Record<Exclude<Tool, "brush">, string>> = { pick: "One more strike!", shovel: "One more scoop!" };
export const STR_ALL_FOUND = "You found everything!";
export const STR_FOR_FUN = "This dig is just for fun. Your points already count!";

export const stillHidden = (count: number): string => (count === 1 ? "One piece is still hidden. Keep digging!" : `${count} pieces are still hidden. Keep digging!`);
export const pointsOf = (points: number, all: number): string => `${points} of ${all} points`;
export const foundOf = (count: number, all: number): string => `${count} of ${all} found`;
