// The constants of the Card Quiz module (editor and player), under their Rust names.
//
// Owns: entry/module/card-quiz/edit/src/config.rs and entry/module/card-quiz/play/src/config.rs.
// Consumers: module/kinds/card-quiz/edit and module/kinds/card-quiz/play.

/** The time limit offered when a module has none (edit/src/config.rs:1). */
export const DEFAULT_TIME_LIMIT = 20;

/** The shortest time a right answer stays on the page before the next round, in ms (play/src/config.rs:1). */
export const SUCCESS_TIME = 3000;

/** How long a wrong answer shows red before its card turns over, in ms. */
export const WRONG_TIME = 600;
