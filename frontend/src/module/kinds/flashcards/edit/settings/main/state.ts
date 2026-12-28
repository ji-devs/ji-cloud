// What the settings step's preview shows: the first pair, as the settings show a pair.
//
// Owns: entry/module/flashcards/edit/src/settings/main/state.rs, and the choice of cards in dom.rs beside it.
// Consumers: ./main.tsx.
// Cases: main.test.tsx.
import type { CardsCard, DisplayMode, ThemeId } from "../../../../../../contract/index";
import { unwrapJi } from "../../../../../../lib/crash";
import { cardToRaw } from "../../../../../groups/cards/edit/state";
import type { Side } from "../../../../../groups/cards/lookup";
import type { Base } from "../state";

export interface MainSettingsState {
  readonly base: Base;
  readonly left: CardsCard;
  readonly right: CardsCard;
}

export interface Preview {
  readonly displayMode: DisplayMode;
  /** Face up. */
  readonly card: CardsCard;
  readonly other: CardsCard;
  readonly side: Side;
  readonly themeId: ThemeId;
}

/** MainSettings::new. Without pairs it crashes; the first step does not let such a module get here. */
export function createMainSettings(base: Base): MainSettingsState {
  const [left, right] = unwrapJi(base.pairs.get()[0]);
  return { base, left: cardToRaw(left), right: cardToRaw(right) };
}

/** Reactive to the display mode and the swap only: the theme is the one of that moment. */
export function preview({ base, left, right }: MainSettingsState): Preview {
  const { displayMode, swap } = base.extra.settings;
  const shown = { displayMode: displayMode.signal(), themeId: base.themeId.get() };
  return swap.signal() ? { ...shown, card: left, other: right, side: "left" } : { ...shown, card: right, other: left, side: "right" };
}
