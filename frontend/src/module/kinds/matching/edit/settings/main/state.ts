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

type PairAt = readonly [CardsCard, CardsCard];

export interface MainSettingsState {
  readonly base: Base;
  /** Shuffled once: a change of the settings keeps the order. */
  readonly pairs: readonly PairAt[];
  /** The pairs in the order of the lower row. */
  readonly bottomOrder: readonly PairAt[];
}

export function createMainSettingsState(base: Base): MainSettingsState {
  const pairs = base.pairs.get().map(([left, right]) => [cardToRaw(left), cardToRaw(right)] as const);
  base.extra.settings.random.shuffle(pairs);
  return { base, pairs, bottomOrder: base.extra.settings.random.shuffle([...pairs]) };
}

/** Reactive: the cards of a row, new objects for every change. */
export function choices({ base, pairs, bottomOrder }: MainSettingsState, row: "top" | "bottom"): Choice[] {
  const { swap, nChoices } = base.extra.settings;
  const topSide: Side = swap.signal() ? "right" : "left";
  const side = row === "top" ? topSide : negateSide(topSide);
  const shown = pairs.slice(0, nChoices.signal());
  return (row === "top" ? shown : bottomOrder.filter((pair) => shown.includes(pair))).map(([left, right]) => ({ card: side === "left" ? left : right, side }));
}
