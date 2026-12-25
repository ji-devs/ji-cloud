// The texts of the card editors that depend on the mode or are used in more than one file.
//
// Owns: components/src/module/_groups/cards/edit/strings.rs, without the texts nothing shows.
// Consumers: groups/cards/edit/sidebar.
import type { CardsMode } from "../../../../contract/index";
import type { Side } from "../lookup";

export const STR_CREATE_NEW_LIST = "Create new list";

const STR_HEADERS: Readonly<Partial<Record<CardsMode, Readonly<Record<Side, string>>>>> = {
  BeginsWith: { left: "Word", right: "First letter" },
  Riddles: { left: "Riddle", right: "Answer" },
  Opposites: { left: "Word", right: "Opposite" },
  Synonyms: { left: "Word", right: "Synonym" },
  Translate: { left: "Word", right: "Translation" },
};

/** The header of a column of the two-column list; the other modes have no such list. */
export function dualListHeader(side: Side, mode: CardsMode): string {
  return STR_HEADERS[mode]?.[side] ?? { left: "LEFT", right: "RIGHT" }[side];
}
