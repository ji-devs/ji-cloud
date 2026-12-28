// The state of one card on the page: which card of which pair it is, whether it is edited, and its menu.
//
// Owns: components/src/module/_groups/cards/edit/main/pair/card/state.rs. A pair's place in the list is looked up when
// it is needed: pairs before it may have been deleted.
// Consumers: ./card.tsx, ./actions.ts, ../pair.tsx.
// Cases: card.test.tsx.
import type { CardsStep } from "../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { Side } from "../../../../lookup";
import type { Card, CardsBase, CardsRawData, Pair } from "../../../state";

/** What the confirm dialog asks, and what a yes does. */
export interface ModalAction {
  readonly title: string;
  readonly content: string;
  readonly confirm: string;
  readonly cancel: string;
  readonly handler: () => void;
}

export interface MainCard<RawData extends CardsRawData, Extra> {
  readonly base: CardsBase<RawData, Extra>;
  readonly step: CardsStep;
  readonly pair: Pair;
  readonly side: Side;
  readonly card: Card;
  readonly other: Card;
  /** The text is edited, or an image is dragged over the card. */
  readonly editingActive: Mutable<boolean>;
  readonly menuOpen: Mutable<boolean>;
  /** The element that holds the open menu's lines. */
  readonly menuContainer: Mutable<HTMLElement | null>;
  readonly confirmAction: Mutable<ModalAction | null>;
}

export function createMainCard<RawData extends CardsRawData, Extra>(
  base: CardsBase<RawData, Extra>,
  step: CardsStep,
  pair: Pair,
  side: Side,
): MainCard<RawData, Extra> {
  const [left, right] = pair;
  return {
    base,
    step,
    pair,
    side,
    card: side === "left" ? left : right,
    other: side === "left" ? right : left,
    editingActive: createMutable(false),
    menuOpen: createMutable(false),
    menuContainer: createMutable<HTMLElement | null>(null),
    confirmAction: createMutable<ModalAction | null>(null),
  };
}

/** `index.get().unwrap_or_default()`: the pair's place now; 0 once it is not in the list any more. */
export function pairIndex<RawData extends CardsRawData, Extra>(state: MainCard<RawData, Extra>): number {
  return Math.max(0, state.base.pairs.get().indexOf(state.pair));
}
