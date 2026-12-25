// The score, the stars and the points of an attempt.
//
// Owns: entry/module/word-puzzles/_common/src/scoring.rs: words found of all words in percent, less 5 per hint.
// Consumers: play/. Cases: common.test.ts.

/** Points taken off per hint. */
export const HINT_PENALTY = 5;
/** A score below this is a "Nice try!". */
export const GOOD_SCORE = 70;

/** 0 to 100. */
export function score(found: number, total: number, hints: number): number {
  if (total === 0) return 0;
  const raw = (Math.min(found, total) / total) * 100 - hints * HINT_PENALTY;
  return Math.min(Math.round(Math.max(raw, 0)), 100);
}

export function stars(value: number): number {
  if (value >= 90) return 3;
  return value >= GOOD_SCORE ? 2 : 1;
}

/** The points for the JIG player: 2 per word, as the other scored modules. */
export function points(bestScore: number, wordsTotal: number): number {
  return Math.round((bestScore / 100) * wordsTotal * 2);
}

/** The higher score, then the fewer hints. */
export function isBetter(value: number, hints: number, best: { readonly score: number; readonly hints: number } | undefined): boolean {
  return best === undefined || value > best.score || (value === best.score && hints < best.hints);
}
