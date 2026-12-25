// The points a player reports to the JIG player.
//
// Owns: components/src/module/_common/play/scoring.rs.
// Consumers: the players that send AddPoints (Memory does not). Cases: audio-slot.test.ts.

/** The points of an item answered at the first try; each miss takes one off. */
export const MAX_POINTS_PER_ITEM = 2;
