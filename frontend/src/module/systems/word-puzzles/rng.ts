// The random numbers of a puzzle: a seed gives the same puzzle on every device.
//
// Owns: entry/module/word-puzzles/_common/src/rng.rs. The saved grids keep their seed, so every draw is the Rust's, in its
// order. Its generator is mulberry32, as lib/random's seededRandom: `index` is Rng::below (the high 32 bits of the product,
// exact in a double for every bound below 2^21), `choose` is Rng::pick, and `shuffle` runs from the last element down too.
// Consumers: ./, module/kinds/word-puzzles. Cases: word-puzzles.test.ts.
import { seededRandom, type Random } from "../../../lib/random";

export type Rng = Random;

/** Rng::new */
export const createRng = (seed: number): Rng => seededRandom(seed);
