// How many guesses a password takes, from the matches found in it (zxcvbn crate 2.2.1, src/scoring.rs).
//
// The arithmetic is the crate's in a wasm32 release build: guesses are u64, saturating or wrapping as each line of the
// crate does, and n_ck counts in a 32-bit usize. Consumers: match.ts (repeats), zxcvbn.ts. Cases: zxcvbn.test.ts.
import { unwrapSome } from "../../../lib/crash";
import { KEYPAD, QWERTY, type AdjacencyGraph } from "./adjacency-graphs";
import type { Match, Pattern } from "./patterns";

const U64_MAX = 2n ** 64n - 1n;
const USIZE_MAX = 2 ** 32 - 1;

const MIN_YEAR_SPACE = 20;
const BRUTEFORCE_CARDINALITY = 10n;
const MIN_GUESSES_BEFORE_GROWING_SEQUENCE = 10_000n;
const MIN_SUBMATCH_GUESSES_SINGLE_CHAR = 10n;
const MIN_SUBMATCH_GUESSES_MULTI_CHAR = 50n;

const saturate = (value: bigint): bigint => (value > U64_MAX ? U64_MAX : value);
const wrap = (value: bigint): bigint => BigInt.asUintN(64, value);
const max = (a: bigint, b: bigint): bigint => (a > b ? a : b);

/** The year now: the crate reads it once per page. */
let year: number | undefined;
export function referenceYear(): number {
  year ??= new Date().getFullYear();
  return year;
}

interface Best {
  readonly match: Match;
  /** The product of the guesses of the sequence's matches. */
  readonly product: bigint;
  /** The overall metric. */
  readonly guesses: bigint;
}

/** most_guessable_match_sequence: the guesses of the cheapest way to cover the password with matches. */
export function guessesOf(password: readonly string[], matches: readonly Match[]): bigint {
  const n = password.length;
  if (n === 0) return 1n;
  const byEnd: Match[][] = password.map(() => []);
  for (const match of matches) unwrapSome(byEnd[match.j]).push(match);
  for (const list of byEnd) list.sort((a, b) => a.i - b.i);
  // Per last character, the best sequence of each length that covers the password up to it.
  const optimal: Map<number, Best>[] = password.map(() => new Map());
  const bestAt = (k: number): Map<number, Best> => unwrapSome(optimal[k]);

  const update = (match: Match, own: bigint, length: number): void => {
    const before = length > 1 ? unwrapSome(bestAt(match.i - 1).get(length - 1)).product : 1n;
    const product = saturate(own * before);
    const additive = length === 1 ? 1n : saturate(MIN_GUESSES_BEFORE_GROWING_SEQUENCE ** BigInt(length - 1));
    const guesses = saturate(saturate(factorial(length) * product) + additive);
    const best = bestAt(match.j);
    for (const [otherLength, other] of best) {
      if (otherLength <= length && other.guesses <= guesses) return;
    }
    best.set(length, { match, product, guesses });
  };

  for (let k = 0; k < n; k++) {
    for (const match of unwrapSome(byEnd[k])) {
      const own = estimate(match, n);
      if (match.i > 0) for (const length of [...bestAt(match.i - 1).keys()]) update(match, own, length + 1);
      else update(match, own, 1);
    }
    for (let i = 0; i <= k; i++) {
      const match: Match = { i, j: k, token: password.slice(i, k + 1), pattern: { kind: "bruteforce" } };
      const own = estimate(match, n);
      if (i === 0) {
        update(match, own, 1);
        continue;
      }
      for (const [length, last] of [...bestAt(i - 1)]) {
        // Two adjacent bruteforce matches are never better than one.
        if (last.match.pattern.kind !== "bruteforce") update(match, own, length + 1);
      }
    }
  }
  let least: bigint | undefined;
  for (const { guesses } of bestAt(n - 1).values()) if (least === undefined || guesses < least) least = guesses;
  return unwrapSome(least);
}

/** A usize product, which wraps. */
function factorial(n: number): bigint {
  let product = 1n;
  for (let i = 2; i <= n; i++) product *= BigInt(i);
  return BigInt.asUintN(32, product);
}

function estimate(match: Match, passwordLength: number): bigint {
  const { length } = match.token;
  const least = length >= passwordLength ? 1n : length === 1 ? MIN_SUBMATCH_GUESSES_SINGLE_CHAR : MIN_SUBMATCH_GUESSES_MULTI_CHAR;
  return max(estimatePattern(match.pattern, match.token), least);
}

function estimatePattern(pattern: Pattern, token: readonly string[]): bigint {
  switch (pattern.kind) {
    case "dictionary":
      return wrap(BigInt(pattern.rank) * uppercaseVariations(token) * l33tVariations(pattern.substitutions, token) * (pattern.reversed ? 2n : 1n));
    case "spatial":
      return spatialGuesses(pattern.graph === "qwerty" || pattern.graph === "dvorak" ? QWERTY : KEYPAD, pattern.turns, pattern.shiftedCount, token.length);
    case "repeat":
      return saturate(pattern.baseGuesses * BigInt(pattern.repeatCount));
    case "sequence":
      return sequenceGuesses(unwrapSome(token[0]), pattern.ascending, token.length);
    case "recentYear":
      return BigInt(yearSpace(Number(token.join(""))));
    case "date":
      return BigInt(yearSpace(pattern.year)) * 365n * (pattern.separator === "" ? 1n : 4n);
    case "bruteforce":
      // At least one guess more than the least of another match, so that the other one wins.
      return max(saturate(BRUTEFORCE_CARDINALITY ** BigInt(token.length)), (token.length === 1 ? MIN_SUBMATCH_GUESSES_SINGLE_CHAR : MIN_SUBMATCH_GUESSES_MULTI_CHAR) + 1n);
  }
}

function yearSpace(of: number): number {
  return Math.max(Math.abs(of - referenceYear()), MIN_YEAR_SPACE);
}

const isUppercase = (char: string): boolean => /^\p{Uppercase}$/u.test(char);
const isLowercase = (char: string): boolean => /^\p{Lowercase}$/u.test(char);
const count = (token: readonly string[], test: (char: string) => boolean): number => token.filter(test).length;

export function uppercaseVariations(token: readonly string[]): bigint {
  const text = token.join("");
  if (token.every(isLowercase) || text.toLowerCase() === text) return 1n;
  const upper = count(token, isUppercase);
  if (((isUppercase(unwrapSome(token[0])) || isUppercase(unwrapSome(token.at(-1)))) && upper === 1) || upper === token.length) return 2n;
  const lower = count(token, isLowercase);
  return choices(upper + lower, Math.min(upper, lower));
}

export function l33tVariations(substitutions: ReadonlyMap<string, string> | null, token: readonly string[]): bigint {
  let variations = 1n;
  const lower = [...token.join("").toLowerCase()];
  for (const [subbedChar, unsubbedChar] of substitutions ?? []) {
    const subbed = count(lower, (char) => char === subbedChar);
    const unsubbed = count(lower, (char) => char === unsubbedChar);
    variations *= subbed === 0 || unsubbed === 0 ? 2n : choices(unsubbed + subbed, Math.min(unsubbed, subbed));
  }
  return wrap(variations);
}

/** The ways to choose 1 to `most` of `n`. */
function choices(n: number, most: number): bigint {
  let sum = 0n;
  for (let i = 1; i <= most; i++) sum += BigInt(nCk(n, i));
  return sum;
}

export function nCk(n: number, k: number): number {
  if (k > n) return 0;
  let r = 1;
  for (let d = 1; d <= k; d++) r = Math.floor(Math.min(r * (n - d + 1), USIZE_MAX) / d);
  return r;
}

function averageDegree(graph: AdjacencyGraph): number {
  let sum = 0;
  for (const neighbors of graph.values()) sum += neighbors.filter((neighbor) => neighbor !== null).length;
  return Math.floor(sum / graph.size);
}

function spatialGuesses(graph: AdjacencyGraph, turns: number, shifted: number, length: number): bigint {
  const starts = BigInt(graph.size);
  const degree = BigInt(averageDegree(graph));
  let guesses = 0n;
  for (let i = 2; i <= length; i++) {
    for (let j = 1; j <= Math.min(turns, i - 1); j++) guesses = saturate(guesses + wrap(BigInt(nCk(i - 1, j - 1)) * starts * degree ** BigInt(j)));
  }
  if (shifted === 0) return guesses;
  const unshifted = length - shifted;
  return saturate(guesses * (unshifted === 0 ? 2n : choices(length, Math.min(shifted, unshifted))));
}

function sequenceGuesses(first: string, ascending: boolean, length: number): bigint {
  // An obvious start, another digit, or a letter.
  const base = "aAzZ019".includes(first) ? 4 : /^[0-9]$/.test(first) ? 10 : 26;
  return BigInt(base * (ascending ? 1 : 2) * length);
}
