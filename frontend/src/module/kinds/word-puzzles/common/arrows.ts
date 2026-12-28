// The arrows of the directions of a puzzle.
//
// Owns: readingArrow. Consumers: edit/base/main, edit/base/sidebar. Cases: common.test.ts.
import type { WordLanguage } from "../../../../contract/index";
import { isRtlLanguage } from "../../../../lib/module-body/word-puzzles/domain";

const MIRRORED: Readonly<Record<string, string>> = { "→": "←", "←": "→", "↘": "↙" };

/** An arrow of a grid that is read from left to right, as it points in a grid of this language. */
export const readingArrow = (arrow: string, language: WordLanguage): string => (isRtlLanguage(language) ? (MIRRORED[arrow] ?? arrow) : arrow);
