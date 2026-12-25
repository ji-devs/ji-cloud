// The constants of the Flashcards player, under their Rust names.
//
// Owns: entry/module/flashcards/play/src/config.rs.
// Consumers: play/base/game/actions.ts.
// Cases: play/base/game/actions.test.ts.

/** The shortest time a turned card shows, in ms: longer when its sounds are longer. */
export const SHOW_TIME = 6000;

/** How long a turned card shows after its last sound, in ms. */
export const TIME_AFTER_SOUND = 3000;

/** The wait while the card turns back before the next one comes, in ms. The turn itself is in the card's styles. */
export const FLIP_TIME = 1000;
