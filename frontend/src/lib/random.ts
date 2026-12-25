// The only source of randomness in the frontend.
//
// Owns: the random draws of the module players and editors (deck and card shuffles, distractor picks: the
// 20 draws listed in the module audit, each at the same point as the rand::thread_rng() call it stands for) and
// the Math.random().to_string() identifiers of the old code. Consumers: module kinds and systems, toasts,
// the audio mixer, analytics tokens. Cases: random.test.ts (fixed seed); browser cases compare draws as sets.
//
// The Rust draws use rand 0.8.5 with an unseeded generator, so no sequence is reproduced, only the algorithms:
// `shuffle` and `choose` follow rand's SliceRandom (rand-0.8.5 src/seq/mod.rs).
import { rustNumberDisplay } from "../contract/index";

export interface Random {
  /** A float in [0, 1). */
  next(): number;
  /** An integer in [0, bound): rand's gen_index. */
  index(bound: number): number;
  /** In place, from the last element down, as SliceRandom::shuffle. */
  shuffle<T>(items: T[]): T[];
  /** One element, or undefined for an empty list, as SliceRandom::choose. */
  choose<T>(items: readonly T[]): T | undefined;
  /** A number printed the way Rust prints an f64 (js_sys::Math::random().to_string()). */
  idString(): string;
}

export function createRandom(next: () => number): Random {
  const index = (bound: number): number => Math.floor(next() * bound);
  return {
    next,
    index,
    shuffle<T>(items: T[]): T[] {
      for (let i = items.length - 1; i >= 1; i--) {
        const j = index(i + 1);
        const a = items[i] as T;
        items[i] = items[j] as T;
        items[j] = a;
      }
      return items;
    },
    choose<T>(items: readonly T[]): T | undefined {
      return items.length === 0 ? undefined : items[index(items.length)];
    },
    idString: () => rustNumberDisplay(next()),
  };
}

/** A deterministic generator (mulberry32) for unit tests and fixed-seed runs. */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return createRandom(() => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

/** The page's generator. */
export const random: Random = createRandom(Math.random);
