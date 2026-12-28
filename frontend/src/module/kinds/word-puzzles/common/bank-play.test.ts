import { expect, it } from "vitest";
import type { WordItem, WordLanguage, WordPuzzlesMode } from "../../../../contract/index";
import { defaultWordPuzzlesPlaySettings, MIN_CROSSWORD_ENTRIES, wordSearchMatches } from "../../../../lib/module-body/word-puzzles";
import { newWordItem } from "../../../../lib/module-body/word-puzzles/domain";
import { bankPlayForContent, buildBankPlay, wordsForPlay, type BankContent } from "./bank-play";

const items = (...texts: string[]): WordItem[] => texts.map((text, i) => newWordItem(`id-${i + 1}`, text, "Suggested"));
const ENGLISH = items("menorah", "dreidel", "latkes", "candles", "shamash", "miracle", "temple", "oil", "maccabee", "olive");
const ids = (count: number): string[] => Array.from({ length: count }, (_, i) => `id-${i + 1}`);
const MODES = ["WordSearch", "Crossword"] satisfies WordPuzzlesMode[];

const content = (words: WordItem[], mode: WordPuzzlesMode, language: WordLanguage = "English"): BankContent => ({
  mode,
  words,
  topic: { text: "", age: "Ages7To9", language },
  play_settings: defaultWordPuzzlesPlaySettings(),
  assess_review: { questions_per_play: 6, ai_mode: mode },
});

it("plays the dealt words in deal order, and without a deal the first ones", () => {
  const bank = content(ENGLISH, "WordSearch");
  expect(wordsForPlay(bank, ["id-5", "id-2", "id-99"]).map(({ text }) => text)).toEqual(["shamash", "dreidel"]);
  expect(wordsForPlay(bank, undefined)).toEqual(ENGLISH.slice(0, 6));
});

it.each(MODES)("a deal makes a %s, the same for the same seed", (mode) => {
  const bank = content(ENGLISH, mode);
  const deal = { questionIds: ids(6), seed: 42 };
  const play = bankPlayForContent(bank, deal);
  expect(play?.mode).toBe(mode);
  if (play?.mode === "WordSearch") expect(wordSearchMatches(play.layout, play.words, "English")).toBe(true);
  if (play?.mode === "Crossword") expect(play.layout.entries.length).toBeGreaterThanOrEqual(MIN_CROSSWORD_ENTRIES);
  expect(bankPlayForContent(bank, deal)).toEqual(play);
});

it("a crossword of words without a common letter is a word search", () => {
  const play = bankPlayForContent(content(items("abc", "def", "ghi", "jkl"), "Crossword"), undefined);
  expect([play?.mode, play?.words.length]).toEqual(["WordSearch", 4]);
});

it.each(MODES)("a Hebrew bank makes a play: %s", (mode) => {
  const words = items("חנוכה", "סביבון", "לביבה", "שמן", "נרות");
  expect(bankPlayForContent(content(words, mode, "Hebrew"), { questionIds: ids(5), seed: 7 })?.words.length).toBeGreaterThan(0);
});

it("a deal with too few known questions plays the first ones", () => {
  const play = bankPlayForContent(content(ENGLISH, "WordSearch"), { questionIds: ["id-999", "id-2"], seed: 7 });
  expect(play?.words).toEqual(ENGLISH.slice(0, 6));
});

it("the last word goes until the others fit; without words there is no play", () => {
  const { directions } = defaultWordPuzzlesPlaySettings();
  const kept = ENGLISH.slice(0, 5);
  const play = buildBankPlay([...kept, ...items("abcdefghijklmnopqrstuvwxyz")], "WordSearch", directions, "English", 3);
  expect(play?.words).toEqual(kept);
  expect(buildBankPlay([], "Crossword", directions, "English", 3)).toBeUndefined();
});
