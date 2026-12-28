// The letters that fill a word search, and the typed keys.
//
// Owns: entry/module/word-puzzles/_common/src/alphabet.rs. Consumers: ./word-search.ts, module/kinds/word-puzzles/play.
// Cases: word-puzzles.test.ts.
import type { WordLanguage } from "../../../contract/index";
import { ENGLISH_LETTERS, HEBREW_BASE_LETTERS } from "../../../lib/module-body/word-puzzles/domain";

/** filler_letters: never a Hebrew final form. */
export const fillerLetters = (language: WordLanguage): readonly string[] => (language === "English" ? ENGLISH_LETTERS : HEBREW_BASE_LETTERS);

/** normalize_key: a typed key as a grid letter; undefined for a key that is no letter of the language. */
export function normalizeKey(key: string, language: WordLanguage): string | undefined {
  if (language === "English") return /^[A-Za-z]$/.test(key) ? key.toUpperCase() : undefined;
  return /^[\u05d0-\u05ea]$/.test(key) ? key : undefined;
}
