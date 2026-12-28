import { describe, expect, it } from "vitest";
import { createRandom, seededRandom } from "./random";

describe("seededRandom", () => {
  it("gives the same sequence for the same seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    const first = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(first);
    expect(first.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(seededRandom(43).next()).not.toBe(first[0]);
  });

  it("pins the fixed-seed sequence (a change here changes every seeded run)", () => {
    const r = seededRandom(1);
    expect([r.index(10), r.index(10), r.index(10), r.index(10)]).toEqual([6, 0, 5, 9]);
    expect(seededRandom(7).shuffle([1, 2, 3, 4, 5, 6])).toEqual([5, 2, 3, 4, 6, 1]);
  });

  it("shuffle is a permutation and works in place; choose picks a member or undefined", () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const r = seededRandom(99);
    const out = r.shuffle(items);
    expect(out).toBe(items);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(r.choose([])).toBeUndefined();
    expect([1, 2, 3]).toContain(r.choose([1, 2, 3]));
  });
});

describe("shuffle follows rand's SliceRandom::shuffle (last index down to 1, j in 0..=i)", () => {
  it("draws len-1 times and swaps i with j", () => {
    let calls = 0;
    const counting = createRandom(() => (calls++, 0.5));
    counting.shuffle([1, 2, 3, 4, 5]);
    expect(calls).toBe(4);
    // next() just below 1 gives j = i every time: nothing moves.
    expect(createRandom(() => 0.999999).shuffle([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
    // next() = 0 gives j = 0 every time: swap(3,0), swap(2,0), swap(1,0).
    expect(createRandom(() => 0).shuffle([1, 2, 3, 4])).toEqual([2, 3, 4, 1]);
  });
});

describe("idString", () => {
  it("prints the draw the way Rust prints an f64 (no exponent)", () => {
    expect(createRandom(() => 1e-7).idString()).toBe("0.0000001");
    expect(createRandom(() => 0.25).idString()).toBe("0.25");
  });
});
