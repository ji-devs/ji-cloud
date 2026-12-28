// The limits of the card editors and the example words of their lists.
//
// Owns: components/src/module/_groups/cards/edit/config.rs. The words are read from
// frontend/config/module/_groups/cards/editor.json (the one copy). Every card editor calls the Rust init before
// it renders, so the words are always there.
// Consumers: groups/cards/edit/{main,sidebar}.
import type { CardsMode } from "../../../../contract/index";
import editorConfig from "../../../../../config/module/_groups/cards/editor.json";

/** Grapheme clusters per cell. */
export const DUAL_LIST_CHAR_LIMIT = 30;
export const SINGLE_LIST_CHAR_LIMIT = 30;
/** px */
export const CARD_TEXT_LIMIT_WIDTH = 122;
export const CARD_TEXT_LIMIT_HEIGHT = 122;

export function getSingleListInitWord(at: number): string | undefined {
  return editorConfig.init.single_list_words[at];
}

type ExampleRows = readonly (readonly [string, string])[];

/** What the columns of these modes ask for; the other modes show a word and its translation. */
const EXAMPLES: Readonly<Partial<Record<CardsMode, ExampleRows>>> = {
  BeginsWith: [["שֶׁמֶשׁ", "ש"], ["Moon", "M"], ["כּוֹכָב", "כ"]],
  Riddles: [["I shine all day", "Sun"], ["I light up the night", "Moon"], ["I twinkle in the sky", "Star"]],
  Opposites: [["Day", "Night"], ["Big", "Small"], ["Hot", "Cold"]],
  Synonyms: [["Happy", "Glad"], ["Big", "Large"], ["Fast", "Quick"]],
};

/** The example words of the two-column list; `column` is 0 or 1. */
export function getDualListInitWord(mode: CardsMode, row: number, column: number): string | undefined {
  return (EXAMPLES[mode] ?? editorConfig.init.dual_list_words)[row]?.[column];
}
