// The Hanukkah sample of the debug routes, in English and Hebrew.
//
// Owns: entry/module/word-puzzles/_common/src/debug.rs. Consumers: edit/debug.ts, play/debug.ts.
// Cases: common.test.ts.
import type { WordItem, WordLanguage, WordPuzzlesContent, WordPuzzlesMode } from "../../../../contract/index";
import { defaultModuleAssist } from "../../../../lib/module-body/body";
import { defaultDesignBaseContent } from "../../../../lib/module-body/design";
import { defaultWordPuzzlesPlaySettings, WORD_PUZZLES_STEPS } from "../../../../lib/module-body/word-puzzles";
import { DEFAULT_THEME_ID } from "../../../../lib/themes";
import { generateCrossword } from "../../../systems/word-puzzles/crossword";
import { defaultInstructions } from "../../../../lib/module-body/word-puzzles/domain";
import { generateWordSearch, gridWords } from "../../../systems/word-puzzles/word-search";

const SAMPLES: Readonly<Record<WordLanguage, { readonly topic: string; readonly words: readonly (readonly [word: string, clue: string])[] }>> = {
  English: {
    topic: "Hanukkah",
    words: [
      ["Maccabee", "Jewish heroes of the Hanukkah story"],
      ["Dreidel", "A spinning top with four letters"],
      ["Menorah", "It holds the Hanukkah candles"],
      ["Shamash", "The helper candle"],
      ["Latkes", "Fried potato pancakes"],
      ["Candle", "We light one more each night"],
      ["Gelt", "Chocolate coins"],
      ["Oil", "It burned for eight days"],
    ],
  },
  Hebrew: {
    topic: "חנוכה",
    words: [
      ["סביבון", "מסתובב ויש עליו ארבע אותיות"],
      ["חנוכייה", "מדליקים בה את הנרות"],
      ["לביבות", "מטגנים אותן בשמן"],
      ["סופגנייה", "עגולה ויש בה ריבה"],
      ["נרות", "מוסיפים אחד בכל ערב"],
      ["שמש", "הנר שמדליק את כולם"],
      ["מכבים", "גיבורי סיפור החנוכה"],
      ["שמן", "דלק שמונה ימים"],
    ],
  },
};
const SAMPLE_SEED = 7;

/** sample_words: suggested words with suggested clues. */
export function sampleWords(language: WordLanguage): WordItem[] {
  return SAMPLES[language].words.map(([text, clue], i) => ({
    id: `00000000-0000-0000-0000-${(i + 1).toString(16).padStart(12, "0")}`,
    text,
    origin: "Suggested",
    image: null,
    audio: null,
    clue: { text: clue, origin: "Suggested", image: null, audio: null },
  }));
}

/** sample_content: with both layouts. */
export function sampleContent(mode: WordPuzzlesMode, language: WordLanguage): WordPuzzlesContent {
  const words = sampleWords(language);
  const { topic } = SAMPLES[language];
  const play_settings = defaultWordPuzzlesPlaySettings();
  const placeable = gridWords(words, language);
  return {
    base: {
      ...defaultDesignBaseContent(DEFAULT_THEME_ID),
      instructions: { ...defaultModuleAssist(), text: defaultInstructions(mode, topic, language) },
    },
    editor_state: { step: WORD_PUZZLES_STEPS.default, steps_completed: [] },
    mode,
    topic: { text: topic, age: "Ages7To9", language },
    words,
    word_search: generateWordSearch(placeable, "Auto", play_settings.directions, language, SAMPLE_SEED) ?? null,
    crossword: generateCrossword(placeable, SAMPLE_SEED),
    play_settings,
  };
}
