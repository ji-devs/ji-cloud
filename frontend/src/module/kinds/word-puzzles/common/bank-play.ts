// The words and the grid of one play in an Assess & Review JIG.
//
// Owns: entry/module/word-puzzles/_common/src/bank_play.rs. The activity keeps every answer of the bank that fits a puzzle;
// each play makes its grid from the words dealt to it, with the seed of the deal.
// Differs from the card kinds: _common/src/bank_play.rs:32-109: the words are found by their own id, and a deal with fewer than
// MIN_WORDS of them plays the first words instead.
// Consumers: play/base/state.ts, edit/base/actions.ts (the sample). Cases: bank-play.test.ts.
import type { CrosswordLayout, Directions, WordItem, WordLanguage, WordPuzzlesContent, WordPuzzlesMode, WordSearchLayout } from "../../../../contract/index";
import { MIN_CROSSWORD_ENTRIES } from "../../../../lib/module-body/word-puzzles";
import { MAX_WORDS, MIN_WORDS } from "../../../../lib/module-body/word-puzzles/validation";
import { generateCrossword } from "../../../systems/word-puzzles/crossword";
import { generateWordSearch, gridWords } from "../../../systems/word-puzzles/word-search";

/** The mode is the one that is played: a crossword that places too few words becomes a word search. */
export type BankPlay =
  | { readonly mode: "WordSearch"; readonly words: readonly WordItem[]; readonly layout: WordSearchLayout }
  | { readonly mode: "Crossword"; readonly words: readonly WordItem[]; readonly layout: CrosswordLayout };

/** The part of the content that a play is made from. */
export type BankContent = Pick<WordPuzzlesContent, "mode" | "topic" | "words" | "play_settings" | "assess_review">;

export interface Deal {
  readonly questionIds: readonly string[];
  readonly seed: number;
}

/** words_for_play: the dealt words in deal order, or without a deal the first `questions_per_play`. */
export function wordsForPlay({ words, assess_review }: BankContent, questionIds: readonly string[] | undefined): WordItem[] {
  if (questionIds === undefined) return words.slice(0, assess_review?.questions_per_play ?? MAX_WORDS);
  return questionIds.flatMap((id) => words.find((word) => word.id === id) ?? []);
}

/** build: a word search that does not fit drops its last word and tries again. Undefined when nothing can be placed. */
export function buildBankPlay(
  words: readonly WordItem[],
  mode: WordPuzzlesMode,
  directions: Directions,
  language: WordLanguage,
  seed: number,
): BankPlay | undefined {
  if (mode === "Crossword" && words.length > 0) {
    const layout = generateCrossword(gridWords(words, language), seed);
    if (layout.entries.length >= MIN_CROSSWORD_ENTRIES) return { mode, words, layout };
  }
  for (let count = words.length; count > 0; count--) {
    const kept = words.slice(0, count);
    const layout = generateWordSearch(gridWords(kept, language), "Auto", directions, language, seed);
    if (layout !== undefined) return { mode: "WordSearch", words: kept, layout };
  }
  return undefined;
}

/** for_content: a deal the bank has moved on from (fewer than MIN_WORDS words left) plays the first words, with its own seed. */
export function bankPlayForContent(content: BankContent, deal: Deal | undefined): BankPlay | undefined {
  const dealt = wordsForPlay(content, deal?.questionIds);
  const words = deal !== undefined && dealt.length < MIN_WORDS ? wordsForPlay(content, undefined) : dealt;
  return buildBankPlay(words, content.mode, content.play_settings.directions, content.topic.language, deal?.seed ?? 1);
}
