// The timing and tuning numbers of the Legacy player (entry/module/legacy/play/src/config.rs).
// Consumers: base/. Cases: config.test.ts.

/** The most workers a page makes. */
export const MAX_WORKERS = 8;
/** ms a hint shows. */
export const HINT_TIME_MS = 3000;
/** ms between the end of a wrong answer's sound and the question asked again. */
export const ASK_QUESTION_WAIT_RE_ASK = 3000;
/** ms without a click after which the question is asked again. */
export const ASK_QUESTION_IDLE_RE_ASK = 10_000;
/** How often a question is asked again to somebody who does nothing. */
export const ASK_QUESTION_IDLE_LIMIT = 2;
/** The wrong click with this number shows the hint. */
export const WRONG_TRIES_UNTIL_HINT = 2;
/** ms a slide shows at least before it goes on by itself. */
export const SLIDE_MIN_TIME_MS = 3000;
/** How far from its place, in fractions of the stage, a dropped puzzle piece may be. */
export const PUZZLE_DISTANCE_THRESHOLD = 0.05;
/** ms the pieces take to leave the picture. */
export const PUZZLE_PREVIEW_DURATION = 1000;
/** ms the whole picture shows before that. */
export const PUZZLE_PREVIEW_DELAY = 500;
/** ms between the last piece and the next slide. */
export const PUZZLE_FINISH_DELAY = 3000;
