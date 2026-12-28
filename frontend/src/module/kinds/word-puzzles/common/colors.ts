// The colors of the words, in list order and starting again after the last.
//
// Owns: entry/module/word-puzzles/_common/src/colors.rs. Consumers: edit/, play/. Cases: common.test.ts.

export const WORD_COLORS = ["#2565d5", "#db2777", "#1f9d55", "#7c3aed", "#c2410c", "#0e7490", "#8a4b2a", "#b45309"] as const;
export type WordColor = (typeof WORD_COLORS)[number];

/** The color of the word at `index`. */
export function wordColor(index: number): WordColor {
  return WORD_COLORS[index % WORD_COLORS.length] ?? WORD_COLORS[0];
}
