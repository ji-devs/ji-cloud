// The letters that fill a word search, the on-screen keyboards and the letter tiles.
//
// Owns: entry/module/word-puzzles/_common/src/alphabet.rs. Consumers: ./word-search.ts, module/kinds/word-puzzles/play.
// Cases: word-puzzles.test.ts.
import type { WordLanguage } from "../../../contract/index";
import { ENGLISH_LETTERS, foldFinal, HEBREW_BASE_LETTERS } from "../../../lib/module-body/word-puzzles/domain";
import { createRng } from "./rng";

/** The two letters of a tile row that are not in the word. */
const DECOYS = 2;

/** filler_letters: never a Hebrew final form. */
export const fillerLetters = (language: WordLanguage): readonly string[] => (language === "English" ? ENGLISH_LETTERS : HEBREW_BASE_LETTERS);

const KEYBOARD_ROWS: Readonly<Record<WordLanguage, readonly (readonly string[])[]>> = {
  English: [[..."QWERTYUIOP"], [..."ASDFGHJKL"], [..."ZXCVBNM"]],
  Hebrew: [[..."קראטוןםפ"], [..."שדגכעיחלךף"], [..."זסבהנמצתץ"]],
};

/** keyboard_rows, in reading order: the Hebrew rows are laid out right to left. */
export const keyboardRows = (language: WordLanguage): readonly (readonly string[])[] => KEYBOARD_ROWS[language];

/** normalize_key: a typed key as a grid letter; undefined for a key that is no letter of the language. */
export function normalizeKey(key: string, language: WordLanguage): string | undefined {
  if (language === "English") return /^[A-Za-z]$/.test(key) ? key.toUpperCase() : undefined;
  return /^[\u05d0-\u05ea]$/.test(key) ? key : undefined;
}

/** letter_tiles: the letters of a word and two that are not in it, shuffled. */
export function letterTiles(letters: readonly string[], language: WordLanguage, seed: number): string[] {
  const rng = createRng(seed);
  const inWord = new Set(letters.map(foldFinal));
  const candidates = fillerLetters(language).filter((letter) => !inWord.has(foldFinal(letter)));
  const tiles = [...letters];
  for (let i = 0; i < DECOYS; i++) {
    const decoy = rng.choose(candidates);
    if (decoy !== undefined) tiles.push(decoy);
  }
  return rng.shuffle(tiles);
}
