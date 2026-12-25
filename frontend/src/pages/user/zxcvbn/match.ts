// The guessable parts of a password: words, keyboard paths, repeats, sequences, years and dates
// (zxcvbn crate 2.2.1, src/matching/mod.rs). Positions count characters (code points), as the crate's do.
// Consumers: zxcvbn.ts. Cases: zxcvbn.test.ts.
import { unwrapSome } from "../../../lib/crash";
import { DVORAK, KEYPAD, MAC_KEYPAD, QWERTY, type AdjacencyGraph } from "./adjacency-graphs";
import { ENGLISH_WIKI, FEMALE_NAMES, MALE_NAMES, PASSWORDS, SURNAMES, US_TV_AND_FILM } from "./frequency-lists";
import type { GraphName, Match } from "./patterns";
import { guessesOf, referenceYear } from "./score";

/** omnimatch: every match of every kind. */
export function matchesOf(password: readonly string[]): Match[] {
  return [
    ...dictionaryMatches(password),
    ...reversedMatches(password),
    ...l33tMatches(password),
    ...spatialMatches(password),
    ...repeatMatches(password),
    ...sequenceMatches(password),
    ...recentYearMatches(password),
    ...dateMatches(password),
  ];
}

// ---------- words ----------

interface Dictionaries {
  readonly ranks: readonly ReadonlyMap<string, number>[];
  /** No word is longer (in UTF-16 units), so no longer part of the password is looked up. */
  readonly longest: number;
}

let dictionaries: Dictionaries | undefined;

/** Word to rank, per list; made at the first use. */
function rankedDictionaries(): Dictionaries {
  if (dictionaries === undefined) {
    const lists = [PASSWORDS, ENGLISH_WIKI, FEMALE_NAMES, SURNAMES, US_TV_AND_FILM, MALE_NAMES].map((list) => list.split(","));
    dictionaries = {
      ranks: lists.map((list) => new Map(list.map((word, at) => [word, at + 1]))),
      longest: lists.flat().reduce((longest, word) => Math.max(longest, word.length), 0),
    };
  }
  return dictionaries;
}

interface Word extends Match {
  readonly word: string;
  readonly rank: number;
}

function words(password: readonly string[]): Word[] {
  // A letter can become two in lower case (U+0130), so the positions in the lower-case text can be off, as in the crate.
  const lower = [...password.join("").toLowerCase()];
  const { ranks, longest } = rankedDictionaries();
  const found: Word[] = [];
  for (let i = 0; i < password.length; i++) {
    let word = "";
    for (let j = i; j < password.length && word.length <= longest; j++) {
      word += unwrapSome(lower[j]);
      for (const dictionary of ranks) {
        const rank = dictionary.get(word);
        if (rank !== undefined) found.push({ i, j, token: password.slice(i, j + 1), word, rank, pattern: { kind: "dictionary", rank, reversed: false, substitutions: null } });
      }
    }
  }
  return found;
}

export function dictionaryMatches(password: readonly string[]): Match[] {
  return words(password);
}

export function reversedMatches(password: readonly string[]): Match[] {
  const last = password.length - 1;
  return words(password.toReversed()).map(({ i, j, token, rank }) => ({
    i: last - j,
    j: last - i,
    token: token.toReversed(),
    pattern: { kind: "dictionary", rank, reversed: true, substitutions: null },
  }));
}

/** A letter and the characters that stand for it. */
const L33T_TABLE: readonly (readonly [string, readonly string[]])[] = [
  ["a", ["4", "@"]],
  ["b", ["8"]],
  ["c", ["(", "{", "[", "<"]],
  ["e", ["3"]],
  ["g", ["6", "9"]],
  ["i", ["1", "!", "|"]],
  ["l", ["1", "|", "7"]],
  ["o", ["0"]],
  ["s", ["$", "5"]],
  ["t", ["+", "7"]],
  ["x", ["%"]],
  ["z", ["2"]],
];

export function l33tMatches(password: readonly string[]): Match[] {
  const found: Match[] = [];
  for (const substitutions of l33tSubstitutions(password)) {
    if (substitutions.size === 0) break;
    for (const { i, j, word, rank } of words(password.map((char) => substitutions.get(char) ?? char))) {
      const token = password.slice(i, j + 1);
      // Only a match with a substitution in it.
      if (token.join("").toLowerCase() === word) continue;
      const used = new Map([...substitutions].filter(([subbed]) => token.includes(subbed)));
      found.push({ i, j, token, pattern: { kind: "dictionary", rank, reversed: false, substitutions: used } });
    }
  }
  return found;
}

/**
 * enumerate_l33t_replacements: each way to read the password's l33t characters. The crate walks the table in the order
 * of a HashMap; here it is the table's own.
 */
export function l33tSubstitutions(password: readonly string[]): ReadonlyMap<string, string>[] {
  let all: (readonly (readonly [string, string])[])[] = [[]];
  for (const [letter, subs] of L33T_TABLE) {
    const relevant = subs.filter((sub) => password.includes(sub));
    if (relevant.length === 0) continue;
    all = relevant.flatMap((char) =>
      all.flatMap((sub) => {
        const at = sub.findIndex(([subbed]) => subbed === char);
        return at < 0 ? [[...sub, [char, letter] as const]] : [sub, [...sub.toSpliced(at, 1), [char, letter] as const]];
      }),
    );
  }
  return all.map((sub) => new Map(sub));
}

// ---------- keyboard paths ----------

const GRAPHS: readonly (readonly [GraphName, AdjacencyGraph])[] = [
  ["qwerty", QWERTY],
  ["dvorak", DVORAK],
  ["keypad", KEYPAD],
  ["macKeypad", MAC_KEYPAD],
];

const SHIFTED_CHARS = "[~!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:\"ZXCVBNM<>?]";

export function spatialMatches(password: readonly string[]): Match[] {
  return GRAPHS.flatMap(([name, graph]) => spatialMatchesIn(password, name, graph));
}

function spatialMatchesIn(password: readonly string[], name: GraphName, graph: AdjacencyGraph): Match[] {
  const found: Match[] = [];
  if (password.length <= 2) return found;
  let i = 0;
  while (i < password.length - 1) {
    let j = i + 1;
    let lastDirection: number | undefined;
    let turns = 0;
    let shiftedCount = (name === "qwerty" || name === "dvorak") && SHIFTED_CHARS.includes(unwrapSome(password[i])) ? 1 : 0;
    for (; j < password.length; j++) {
      const char = unwrapSome(password[j]);
      const neighbors = graph.get(unwrapSome(password[j - 1])) ?? [];
      const direction = neighbors.findIndex((keys) => keys?.includes(char) === true);
      if (direction < 0) break;
      // The second character of a key is the shifted one.
      if (neighbors[direction]?.indexOf(char) === 1) shiftedCount += 1;
      if (lastDirection !== direction) {
        turns += 1;
        lastDirection = direction;
      }
    }
    // Not for a path of one or two keys.
    if (j - i > 2) found.push({ i, j: j - 1, token: password.slice(i, j), pattern: { kind: "spatial", graph: name, turns, shiftedCount } });
    i = j;
  }
  return found;
}

// ---------- repeats ----------

export function repeatMatches(password: readonly string[]): Match[] {
  const found: Match[] = [];
  let from = 0;
  while (from < password.length) {
    const text = password.slice(from).join("");
    const greedy = /([^\n]+)\1+/u.exec(text);
    const lazy = /([^\n]+?)\1+/u.exec(text);
    if (greedy === null || lazy === null) break;
    // Greedy wins for "aabaab", lazy for "aaaaa". What greedy repeats can itself be a repeat.
    const greedyWins = [...greedy[0]].length > [...lazy[0]].length;
    const match = greedyWins ? greedy : lazy;
    const base = [...unwrapSome(greedyWins ? /^([^\n]+?)\1+$/u.exec(match[0])?.[1] : match[1])];
    const token = [...match[0]];
    const i = from + [...text.slice(0, match.index)].length;
    const j = i + token.length - 1;
    found.push({ i, j, token, pattern: { kind: "repeat", baseGuesses: guessesOf(base, matchesOf(base)), repeatCount: Math.floor(token.length / base.length) } });
    from = j + 1;
  }
  return found;
}

// ---------- sequences ----------

const MAX_DELTA = 5;

/** Runs with the same distance between code points, such as "abcd", "9753" or a part of the Greek alphabet. */
export function sequenceMatches(password: readonly string[]): Match[] {
  const found: Match[] = [];
  if (password.length <= 1) return found;
  const codeAt = (at: number): number => unwrapSome(unwrapSome(password[at]).codePointAt(0));
  const add = (i: number, j: number, delta: number): void => {
    const distance = Math.abs(delta);
    if ((j - i > 1 || distance === 1) && distance > 0 && distance <= MAX_DELTA) found.push({ i, j, token: password.slice(i, j + 1), pattern: { kind: "sequence", ascending: delta > 0 } });
  };
  let i = 0;
  let lastDelta = 0;
  for (let k = 1; k < password.length; k++) {
    const delta = codeAt(k) - codeAt(k - 1);
    if (lastDelta === 0) lastDelta = delta;
    if (lastDelta === delta) continue;
    add(i, k - 1, lastDelta);
    i = k - 1;
    lastDelta = delta;
  }
  add(i, password.length - 1, lastDelta);
  return found;
}

// ---------- years and dates ----------

export function recentYearMatches(password: readonly string[]): Match[] {
  const text = password.join("");
  return [...text.matchAll(/19[0-9]{2}|20[0-9]{2}/gu)].map((match) => {
    const i = [...text.slice(0, match.index)].length;
    return { i, j: i + 3, token: [...match[0]], pattern: { kind: "recentYear" } };
  });
}

const DATE_MIN_YEAR = 1000;
const DATE_MAX_YEAR = 2050;

/** Where the second and the third number start, by the number of digits. */
const DATE_SPLITS: ReadonlyMap<number, readonly (readonly [number, number])[]> = new Map([
  [4, [[1, 2], [2, 3]]],
  [5, [[1, 3], [2, 3]]],
  [6, [[1, 2], [2, 4], [4, 5]]],
  [7, [[1, 3], [2, 3], [4, 5], [4, 6]]],
  [8, [[2, 4], [4, 6]]],
]);

export function dateMatches(password: readonly string[]): Match[] {
  const found: Match[] = [];
  const add = (i: number, j: number, separator: string, year: number): void => {
    found.push({ i, j, token: password.slice(i, j + 1), pattern: { kind: "date", separator, year } });
  };
  for (let i = 0; i < password.length - 3; i++) {
    for (let j = i + 3; j < Math.min(i + 8, password.length); j++) {
      const text = password.slice(i, j + 1).join("");
      if (!/^[0-9]{4,8}$/.test(text)) continue;
      const years = unwrapSome(DATE_SPLITS.get(text.length)).flatMap(([k, l]) => yearOf(Number(text.slice(0, k)), Number(text.slice(k, l)), Number(text.slice(l))) ?? []);
      // The year nearest to now takes the fewest guesses; the first of two equally near ones.
      const [year] = years.toSorted((a, b) => Math.abs(a - referenceYear()) - Math.abs(b - referenceYear()));
      if (year !== undefined) add(i, j, "", year);
    }
  }
  for (let i = 0; i < password.length - 5; i++) {
    for (let j = i + 5; j < Math.min(i + 10, password.length); j++) {
      const parts = /^([0-9]{1,4})([\p{White_Space}/\\_.-])([0-9]{1,2})\2([0-9]{1,4})$/u.exec(password.slice(i, j + 1).join(""));
      if (parts === null) continue;
      const year = yearOf(Number(parts[1]), Number(parts[3]), Number(parts[4]));
      if (year !== null) add(i, j, unwrapSome(parts[2]), year);
    }
  }
  // Not a date inside a longer one.
  return found.filter((match) => !found.some((other) => other !== match && other.i <= match.i && other.j >= match.j));
}

/** map_ints_to_ymd: the year of three numbers that can be a date, or null. */
export function yearOf(first: number, second: number, third: number): number | null {
  if (second > 31 || second === 0) return null;
  const all = [first, second, third];
  if (all.some((n) => (n > 99 && n < DATE_MIN_YEAR) || n > DATE_MAX_YEAR)) return null;
  const over = (limit: number): number => all.filter((n) => n > limit).length;
  if (over(31) >= 2 || over(12) === 3 || all.filter((n) => n === 0).length >= 2) return null;
  const splits = [[third, first, second], [first, second, third]] as const;
  for (const [year, a, b] of splits) {
    if (year >= DATE_MIN_YEAR && year <= DATE_MAX_YEAR) return isDayAndMonth(a, b) ? year : null;
  }
  for (const [year, a, b] of splits) {
    if (isDayAndMonth(a, b)) return year > 99 ? year : year > 50 ? year + 1900 : year + 2000;
  }
  return null;
}

function isDayAndMonth(first: number, second: number): boolean {
  const fits = (day: number, month: number): boolean => day >= 1 && day <= 31 && month >= 1 && month <= 12;
  return fits(first, second) || fits(second, first);
}
