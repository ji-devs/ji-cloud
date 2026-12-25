// The crate's own test values (zxcvbn 2.2.1: src/lib.rs, src/scoring.rs, src/matching/mod.rs).
import { afterEach, expect, it, vi } from "vitest";
import { dateMatches, dictionaryMatches, l33tMatches, l33tSubstitutions, recentYearMatches, repeatMatches, reversedMatches, sequenceMatches, spatialMatches } from "./match";
import { l33tVariations, nCk, uppercaseVariations } from "./score";
import { passwordGuesses, passwordScore } from "./zxcvbn";

afterEach(() => vi.useRealTimers());

it.each([
  ["r0sebudmaelstrom11/20/91aaaa", 4],
  ["𐰊𐰂𐰄𐰀𐰁", 1],
  ["r0sebudmaelstrom丂/20/91aaaa", 4],
  ["Imaginative-Say-Shoulder-Dish-0", 4],
  ["TestMeNow!", 3],
  ["hey<123", 2],
  ["08märz2010", 3],
])("scores %s as %i", (password, score) => {
  expect(passwordScore(password)).toBe(score);
});

it("counts the crate's guesses", () => {
  expect(passwordGuesses("TestMeNow!")).toBe(372_010_000n);
  expect(passwordGuesses("hey<123")).toBe(1_010_000n);
  expect(passwordGuesses("08märz2010")).toBe(100_010_000n);
  expect(passwordGuesses("!QASW@#EDFR$%TGHY^&UJKI*(OL")).toBe(2n ** 64n - 1n);
});

it("looks at the first 100 characters only", () => {
  const start = "ab".repeat(50);
  expect(passwordGuesses(`${start}Qz7#unguessable&Vx`)).toBe(passwordGuesses(start));
});

it("counts combinations, in 32 bits", () => {
  const values: [number, number, number][] = [[0, 0, 1], [1, 0, 1], [5, 0, 1], [0, 1, 0], [0, 5, 0], [2, 1, 2], [4, 2, 6], [33, 7, 4_272_048]];
  for (const [n, k, result] of values) expect(nCk(n, k)).toBe(result);
  expect(nCk(60, 30)).toBeLessThan(2 ** 32);
});

it.each<[string, number]>([
  ["a", 1],
  ["A", 2],
  ["abcdef", 1],
  ["Abcdef", 2],
  ["abcdeF", 2],
  ["ABCDEF", 2],
  ["aBcdef", 6],
  ["aBcDef", 6 + 15],
  ["ABCDEf", 6],
  ["aBCDEf", 6 + 15],
])("uppercase variations of %s are %i", (word, variations) => {
  expect(uppercaseVariations([...word])).toBe(BigInt(variations));
});

it.each<[string, number, [string, string][]]>([
  ["a", 1, []],
  ["4", 2, [["4", "a"]]],
  ["4pple", 2, [["4", "a"]]],
  ["abcet", 1, []],
  ["4bcet", 2, [["4", "a"]]],
  ["a8cet", 2, [["8", "b"]]],
  ["48cet", 4, [["4", "a"], ["8", "b"]]],
  ["a4a4aa", 6 + 15, [["4", "a"]]],
  ["Aa44aA", 6 + 15, [["4", "a"]]],
])("l33t variations of %s are %i", (word, variations, substitutions) => {
  expect(l33tVariations(new Map(substitutions), [...word])).toBe(BigInt(variations));
});

const tokens = (matches: readonly { i: number; j: number; token: readonly string[] }[]): string[] => matches.map(({ i, j, token }) => `${i}-${j} ${token.join("")}`);

it("finds words, also reversed and in l33t", () => {
  expect(tokens(dictionaryMatches([..."motherboard"]))).toEqual(expect.arrayContaining(["0-5 mother", "0-10 motherboard", "6-10 board"]));
  expect(tokens(dictionaryMatches([..."BoaRdZ"]))).toContain("0-4 BoaRd");
  expect(tokens(reversedMatches([..."0123456789"]))).toContain("1-6 123456");
  expect(tokens(l33tMatches([..."p4ssword"]))).toContain("0-7 p4ssword");
  expect(tokens(l33tMatches([..."{pasSword"]))).not.toContain("0-8 pasSword");
  expect(l33tMatches([..."password"])).toEqual([]);
});

it("reads a l33t character in every way", () => {
  const readings = (text: string): string[] => l33tSubstitutions([...text]).map((sub) => [...sub].map(([subbed, letter]) => `${subbed}${letter}`).sort().join(" ")).sort();
  expect(readings("abc")).toEqual([""]);
  expect(readings("4@")).toEqual(["4a", "@a"]);
  expect(new Set(readings("7"))).toEqual(new Set(["7l", "7t"]));
});

it("finds keyboard paths with their turns and shifted keys", () => {
  const found = spatialMatches([..."rz!6tfGHJ%z"]);
  expect(found).toContainEqual({ i: 3, j: 8, token: [..."6tfGHJ"], pattern: { kind: "spatial", graph: "qwerty", turns: 2, shiftedCount: 3 } });
  expect(found.filter(({ pattern }) => pattern.kind === "spatial" && pattern.graph === "qwerty")).toHaveLength(1);
  expect(spatialMatches([..."/qw"])).toEqual([]);
  expect(spatialMatches([..."159-"]).map(({ pattern }) => pattern)).toContainEqual({ kind: "spatial", graph: "keypad", turns: 1, shiftedCount: 0 });
});

it("finds repeats, with the shortest base", () => {
  expect(tokens(repeatMatches([..."&ab1ab1ab1u"]))).toEqual(["1-9 ab1ab1ab1"]);
  expect(repeatMatches([..."aabaabaabaab"])[0]?.pattern).toMatchObject({ kind: "repeat", repeatCount: 4 });
  expect(repeatMatches([..."aaaaa"])[0]?.pattern).toMatchObject({ kind: "repeat", repeatCount: 5 });
  expect(tokens(repeatMatches([..."BBB1111aaaaa@@@@@@"]))).toEqual(["0-2 BBB", "3-6 1111", "7-11 aaaaa", "12-17 @@@@@@"]);
});

it("finds sequences by code point distance", () => {
  expect(tokens(sequenceMatches([..."abcdb975zy"]))).toEqual(["0-3 abcd", "5-7 975", "8-9 zy"]);
  expect(tokens(sequenceMatches([..."acegi"]))).toEqual(["0-4 acegi"]);
  expect(sequenceMatches([..."aaa"])).toEqual([]);
});

it("finds years and dates", () => {
  vi.useFakeTimers({ now: new Date("2026-06-01") });
  expect(tokens(recentYearMatches([..."ä1998x2019"]))).toEqual(["1-4 1998", "6-9 2019"]);
  const year = (text: string): unknown => dateMatches([...text]).map(({ pattern }) => (pattern.kind === "date" ? [pattern.separator, pattern.year] : null));
  for (const separator of ["", " ", "-", "/", "\\", "_", "."]) expect(year(["13", "2", "1921"].join(separator))).toEqual([[separator, 1921]]);
  expect(year("111504")).toEqual([["", 2004]]);
  expect(year("1/1-91")).toEqual([]);
  // Only the longest date of a part.
  expect(tokens(dateMatches([..."a1/1/91!"]))).toEqual(["1-6 1/1/91"]);
});
