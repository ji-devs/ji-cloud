// The word lists a new card module starts with, and the ones of the debug fixtures.
//
// Owns: components/src/module/_groups/cards/play/config.rs, with the words of
// frontend/config/module/_groups/cards/editor.json (config.test.ts fails if the two differ). MAX_LIST_WORDS is the one
// of lib/module-body/cards.
// Consumers: the debug fixtures of Card Quiz, Flashcards and Matching (their entries call init), the cards editor.
// Cases: config.test.ts.
import type { CardsMode } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";

interface InitConfig {
  readonly singleListWords: readonly string[];
  readonly dualListWords: readonly (readonly [string, string])[];
}

/** editor.json, `init`. */
export const INIT_WORDS: InitConfig = {
  singleListWords: ["שֶׁמֶשׁ", "Sun", "יָרֵחַ", "Moon", "כּוֹכָב", "Star"],
  dualListWords: [
    ["שֶׁמֶשׁ", "Sun"],
    ["יָרֵחַ", "Moon"],
    ["כּוֹכָב", "Star"],
  ],
};

let config: InitConfig | undefined;

/** Until it runs, the init words are absent and getDebugPairs crashes. */
export function init(): void {
  config ??= INIT_WORDS;
}

export function getDebugPairs(mode: CardsMode): [string, string][] {
  const { singleListWords, dualListWords } = unwrapJi(config);
  switch (mode) {
    case "Duplicate":
      return singleListWords.slice(1).map((word) => [word, word]);
    case "WordsAndImages":
      return singleListWords.map((word) => [word, ""]);
    // Images/Images does not use lists at all.
    case "Images":
      return [["", ""]];
    default:
      return dualListWords.map(([left, right]) => [left, right]);
  }
}
