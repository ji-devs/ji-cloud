// What the settings step's preview shows: the first pairs of a shuffle made when the step opens.
//
// Owns: entry/module/matching/edit/src/settings/main/state.rs.
// Consumers: ./main.tsx. Cases: main.test.tsx.
import type { CardsCard } from "../../../../../../contract/index";
import { cardToRaw } from "../../../../../groups/cards/edit/state";
import { negateSide, type Side } from "../../../../../groups/cards/lookup";
import type { Base } from "../state";

export interface Choice {
  readonly card: CardsCard;
  readonly side: Side;
}

export interface MainSettingsState {
  readonly base: Base;
  /** Shuffled once: a change of the settings keeps the order. */
  readonly pairs: readonly (readonly [CardsCard, CardsCard])[];
}

export function createMainSettingsState(base: Base): MainSettingsState {
  const pairs = base.pairs.get().map(([left, right]) => [cardToRaw(left), cardToRaw(right)] as const);
  base.extra.settings.random.shuffle(pairs);
  return { base, pairs };
}

/** Reactive: the cards of a row, new objects for every change. The two rows have the same order (PB-Q-matching-24). */
export function choices({ base, pairs }: MainSettingsState, row: "top" | "bottom"): Choice[] {
  const { swap, nChoices } = base.extra.settings;
  const topSide: Side = swap.signal() ? "right" : "left";
  const side = row === "top" ? topSide : negateSide(topSide);
  return pairs.slice(0, nChoices.signal()).map(([left, right]) => ({ card: side === "left" ? left : right, side }));
}
