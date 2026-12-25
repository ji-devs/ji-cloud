// The form a word has in a grid, whether a word and a list of words can be used, and the limits of both.
//
// Copies shared/rust/src/domain/module/body/word_puzzles/validation.rs and the limits of word_puzzles.rs that it checks.
// same_letter, the letters and WordError::message are in domain.ts. Used by:
// index.ts, lib/assess-review.ts and module/kinds/word-puzzles. The server applies the same rules when it stores a
// question bank.
// Checked by: word-puzzles.test.ts against contract/generated/fixtures/word-puzzles-domain.json.
import type { Result, WordItem, WordLanguage, WordPuzzlesMode } from "../../../contract/index";

/** The fewest words a puzzle can be played with (word_puzzles.rs:23). */
export const MIN_WORDS = 4;
/** The most words a puzzle can have (word_puzzles.rs:25). */
export const MAX_WORDS = 15;

/** WordError. Duplicate is the answer of the list rules only. */
export type WordError =
  | { readonly kind: "Empty" | "WrongLanguage" | "MixedScripts" | "InvalidCharacters" | "Duplicate" }
  | { readonly kind: "TooShort"; readonly min: number }
  | { readonly kind: "TooLong"; readonly max: number };

/** Limits that suit both modes, used for suggested words since the list is shared (validation.rs). */
export const SUGGESTION_LENGTH_LIMITS: readonly [min: number, max: number] = [3, 10];

/** is_ignored and is_hebrew_mark: White_Space, hyphens, apostrophes, geresh, niqqud and cantillation. */
const NOT_IN_GRID = /[\p{White_Space}\-\u2010\u2011\u2013'\u2018\u2019\u05f3\u0591-\u05c7]/gu;

/** grid_form: the word as a grid holds it. Only ASCII letters are uppercased. */
export function gridForm(text: string, language: WordLanguage): string {
  const stripped = text.replace(NOT_IN_GRID, "");
  return language === "English" ? stripped.replace(/[a-z]/g, (letter) => letter.toUpperCase()) : stripped;
}

/** grid_letters: the grid form, one letter per entry (how layouts store cells). */
export function gridLetters(text: string, language: WordLanguage): string[] {
  return [...gridForm(text, language)];
}

/** word_length_limits: the fewest and most letters a word may have in a mode. */
export const WORD_LENGTH_LIMITS: Readonly<Record<WordPuzzlesMode, readonly [min: number, max: number]>> = {
  WordSearch: [3, 10],
  Crossword: [2, 12],
};

/** validate_word_with_limits: the grid form, or why the word can't be used. */
export function validateWordWithLimits(text: string, language: WordLanguage, [min, max]: readonly [min: number, max: number]): Result<string, WordError> {
  const refuse = (error: WordError): Result<string, WordError> => ({ ok: false, error });
  const form = gridForm(text, language);
  if (form === "") return refuse({ kind: "Empty" });
  if (/[A-Za-z]/.test(form) && /[\u05d0-\u05ea]/.test(form)) return refuse({ kind: "MixedScripts" });
  const [own, other] = language === "English" ? [/^[A-Z]+$/, /^[\u05d0-\u05ea]+$/] : [/^[\u05d0-\u05ea]+$/, /^[A-Za-z]+$/];
  if (!own.test(form)) return refuse({ kind: other.test(form) ? "WrongLanguage" : "InvalidCharacters" });
  if (form.length < min) return refuse({ kind: "TooShort", min });
  if (form.length > max) return refuse({ kind: "TooLong", max });
  return { ok: true, value: form };
}

/** word_errors: the problem of each word, or undefined; Duplicate for a valid word whose grid form came before. */
export function wordErrors(texts: readonly string[], language: WordLanguage, mode: WordPuzzlesMode): (WordError | undefined)[] {
  const seen = new Set<string>();
  return texts.map((text) => {
    const word = validateWordWithLimits(text, language, WORD_LENGTH_LIMITS[mode]);
    if (!word.ok) return word.error;
    if (seen.has(word.value)) return { kind: "Duplicate" };
    seen.add(word.value);
    return undefined;
  });
}

/** ListError */
export type ListError = { readonly kind: "TooFew" | "TooMany" } | { readonly kind: "Word"; readonly index: number; readonly error: WordError };

/** validate_word_list: MIN_WORDS to MAX_WORDS words, each valid, no duplicates. A word's problem comes before the count's. */
export function validateWordList(words: readonly Pick<WordItem, "text">[], language: WordLanguage, mode: WordPuzzlesMode): Result<null, ListError> {
  const errors = wordErrors(words.map(({ text }) => text), language, mode);
  for (const [index, error] of errors.entries()) {
    if (error !== undefined) return { ok: false, error: { kind: "Word", index, error } };
  }
  if (words.length < MIN_WORDS) return { ok: false, error: { kind: "TooFew" } };
  return words.length > MAX_WORDS ? { ok: false, error: { kind: "TooMany" } } : { ok: true, value: null };
}
