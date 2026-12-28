// Every output of word-puzzles-domain.json, written by the Rust these files copy (shared/rust/tests/contract/
// module_body.rs), reproduced by the copies and by computeFits of lib/assess-review.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { CrosswordLayout, ModuleKind, WordItem, WordLanguage, WordPuzzlesMode, WordSearchLayout } from "../../../contract/index";
import { bankWordLanguage, computeFits } from "../../assess-review";
import { crosswordMatches, crosswordSolution, MAX_GRID_SIZE, MIN_CROSSWORD_ENTRIES, MIN_GRID_SIZE, wordSearchMatches } from "./index";
import {
  gridForm,
  MAX_WORDS,
  MIN_WORDS,
  SUGGESTION_LENGTH_LIMITS,
  validateWordList,
  validateWordWithLimits,
  WORD_LENGTH_LIMITS,
  wordErrors,
} from "./validation";

const fixture: {
  MIN_WORDS: number;
  MAX_WORDS: number;
  MIN_CROSSWORD_ENTRIES: number;
  MIN_GRID_SIZE: number;
  MAX_GRID_SIZE: number;
  SUGGESTION_LENGTH_LIMITS: number[];
  wordLengthLimits: Record<WordPuzzlesMode, number[]>;
  languages: Record<WordLanguage, { leftOut: string; letters: string; words: { text: string; gridForm: string; valid: unknown }[] }>;
  fits: { language: string; wordLanguage: WordLanguage; questions: { answer: string; fits: ModuleKind[] }[] }[];
  lists: { language: WordLanguage; mode: WordPuzzlesMode; texts: string[]; errors: unknown[]; valid: unknown }[];
  /** The cells are written on one line. */
  wordSearches: { words: WordItem[]; language: WordLanguage; layout: Omit<WordSearchLayout, "cells"> & { cells: string }; matches: boolean }[];
  /** The solution is written on one line, "-" for a black square. */
  crosswords: { words: WordItem[]; layout: CrosswordLayout; solution: string | null; matches: boolean }[];
} = JSON.parse(readFileSync(path.resolve(__dirname, "../../../contract/generated/fixtures/word-puzzles-domain.json"), "utf8"));

/** The code points for which `test` holds, in hexadecimal, as the writer lists them. */
function codePoints(test: (character: string) => boolean): string {
  const found: string[] = [];
  for (let code = 0; code <= 0x10_ffff; code++) {
    const surrogate = code >= 0xd800 && code <= 0xdfff;
    if (!surrogate && test(String.fromCodePoint(code))) found.push(code.toString(16));
  }
  return found.join(" ");
}

describe("word-puzzles-domain.json", () => {
  it("limits", () => {
    expect({ MIN_WORDS, MAX_WORDS, SUGGESTION_LENGTH_LIMITS, MIN_CROSSWORD_ENTRIES, MIN_GRID_SIZE, MAX_GRID_SIZE }).toEqual({
      MIN_CROSSWORD_ENTRIES: fixture.MIN_CROSSWORD_ENTRIES,
      MIN_GRID_SIZE: fixture.MIN_GRID_SIZE,
      MAX_GRID_SIZE: fixture.MAX_GRID_SIZE,
      MIN_WORDS: fixture.MIN_WORDS,
      MAX_WORDS: fixture.MAX_WORDS,
      SUGGESTION_LENGTH_LIMITS: fixture.SUGGESTION_LENGTH_LIMITS,
    });
    expect(WORD_LENGTH_LIMITS).toEqual(fixture.wordLengthLimits);
  });

  it.each(["English", "Hebrew"] as const)("%s: every character, and words at and around each limit and error", (language) => {
    const rows = fixture.languages[language];
    expect(codePoints((c) => gridForm(c, language) === "")).toBe(rows.leftOut);
    expect(codePoints((c) => validateWordWithLimits(c, language, [1, 1]).ok)).toBe(rows.letters);
    expect(rows.words).toHaveLength(24);
    for (const row of rows.words) {
      expect(gridForm(row.text, language), row.text).toBe(row.gridForm);
      expect(validateWordWithLimits(row.text, language, SUGGESTION_LENGTH_LIMITS), row.text).toEqual(row.valid);
    }
  });

  it("the activities the questions of a bank fit", () => {
    expect(fixture.fits.map(({ questions }) => questions.length)).toEqual([8, 8, 8, 8]);
    for (const { language, wordLanguage, questions } of fixture.fits) {
      expect(bankWordLanguage({ brief: { language } }), language).toBe(wordLanguage);
      expect(computeFits(questions, wordLanguage), language).toEqual(questions.map(({ fits }) => fits));
    }
  });

  it("the problems of a word list", () => {
    expect(fixture.lists).toHaveLength(20);
    for (const { language, mode, texts, errors, valid } of fixture.lists) {
      const label = `${language} ${mode} ${texts.join()}`;
      expect(wordErrors(texts, language, mode).map((error) => error ?? null), label).toEqual(errors);
      expect(validateWordList(texts.map((text) => ({ text })), language, mode), label).toEqual(valid);
    }
  });

  it("whether a stored word search is the one of the words", () => {
    expect(fixture.wordSearches).toHaveLength(29);
    expect(new Set(fixture.wordSearches.map(({ matches }) => matches))).toEqual(new Set([true, false]));
    for (const [index, { words, language, layout, matches }] of fixture.wordSearches.entries()) {
      const cells = layout.cells.split(" ");
      expect(wordSearchMatches({ ...layout, cells }, words, language), `row ${index}`).toBe(matches);
    }
  });

  it("the solution of a stored crossword, and whether it is the one of the words", () => {
    expect(fixture.crosswords).toHaveLength(11);
    expect(new Set(fixture.crosswords.map(({ matches }) => matches))).toEqual(new Set([true, false]));
    for (const [index, { words, layout, solution, matches }] of fixture.crosswords.entries()) {
      const letters = crosswordSolution(layout, words, "English");
      expect(letters?.map((letter) => letter ?? "-").join(" ") ?? null, `row ${index}`).toBe(solution);
      expect(crosswordMatches(layout, words, "English"), `row ${index}`).toBe(matches);
    }
  });
});
