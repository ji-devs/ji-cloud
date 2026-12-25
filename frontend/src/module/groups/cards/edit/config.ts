// The limits of the card editors and the example words of their lists.
//
// Owns: components/src/module/_groups/cards/edit/config.rs. The words are read from
// frontend/config/module/_groups/cards/editor.json (the one copy). Every card editor calls the Rust init before
// it renders, so the words are always there.
// Consumers: groups/cards/edit/{main,sidebar}.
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

/** `column` is 0 or 1. */
export function getDualListInitWord(row: number, column: number): string | undefined {
  return editorConfig.init.dual_list_words[row]?.[column];
}
