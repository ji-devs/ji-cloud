// The timing and tuning numbers of the Legacy player (entry/module/legacy/play/src/config.rs).
// Consumers: base/. Cases: config.test.ts.

/** A page makes at most one worker more than this. */
// Legacy behavior: entry/module/legacy/play/src/base/state.rs:174 (PB-Q-legacy-23): the count is compared with <=.
export const MAX_WORKERS = 8;
/** ms a hint shows. */
export const HINT_TIME_MS = 3000;
/** ms between the end of a wrong answer's sound and the question asked again. */
export const ASK_QUESTION_WAIT_RE_ASK = 3000;
/** Wrong clicks without a hint; the next one shows it. */
export const WRONG_TRIES_UNTIL_HINT = 2;
/** How far from its place, in fractions of the stage, a dropped puzzle piece may be. */
export const PUZZLE_DISTANCE_THRESHOLD = 0.05;
/** ms the pieces take to leave the picture. */
export const PUZZLE_PREVIEW_DURATION = 1000;
/** ms the whole picture shows before that. */
export const PUZZLE_PREVIEW_DELAY = 500;
/** ms between the last piece and the next slide. */
export const PUZZLE_FINISH_DELAY = 3000;
