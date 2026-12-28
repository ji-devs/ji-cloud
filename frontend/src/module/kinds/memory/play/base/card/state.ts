// One card of a Memory game: its content, its partner, and its flight once the pair is found.
//
// Owns: entry/module/memory/play/src/base/card/state.rs. The same state draws the card on the board and in the sidebar.
// Consumers: base/state.ts, stage/game/, sidebar/. Cases: base/state.test.ts.
import type { CardsCard } from "../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Side } from "../../../../../groups/cards/lookup";
import type { Animation } from "./animation";

export interface CardState {
  readonly card: CardsCard;
  readonly id: number;
  readonly otherId: number;
  readonly side: Side;
  /** How many pairs were found before this one; undefined until it is found. */
  readonly foundIndex: Mutable<number | undefined>;
  readonly animation: Mutable<Animation | undefined>;
  /** The card's element on the board. */
  mainElem: HTMLElement | undefined;
}

export function createCardState(card: CardsCard, id: number, otherId: number, side: Side): CardState {
  return { card, id, otherId, side, foundIndex: createMutable<number | undefined>(undefined), animation: createMutable<Animation | undefined>(undefined), mainElem: undefined };
}

/** Reactive. By the animation and not by foundIndex, so that the card moves only once its transform is set. */
export function isFound(card: CardState): boolean {
  return card.animation.signal() !== undefined;
}

export function isFlipped(id: number, flip: readonly number[]): boolean {
  return flip.includes(id);
}

/** Reactive: the flight is over. */
export function hasEnded(card: CardState): boolean {
  return card.animation.signal()?.state.signal().finished === true;
}
