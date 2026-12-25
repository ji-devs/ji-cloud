// What the settings step's preview shows: a round about one of the pairs, chosen when the step opens. The options are in a
// new order after every change of the number of choices or of the sides.
//
// Owns: entry/module/card-quiz/edit/src/settings/main/state.rs.
// Consumers: ./main.tsx.
// Cases: state.test.ts.
import type { CardPair, CardsCard } from "../../../../../../contract/index";
import { index } from "../../../../../../lib/crash";
import type { RoundsExtra } from "../../../../../groups/cards/edit/kind/settings/state";
import { cardToRaw, type CardsBase } from "../../../../../groups/cards/edit/state";
import { negateSide, type Side } from "../../../../../groups/cards/lookup";
import type { RawData } from "../../../body";

export interface MainSettingsState {
  readonly base: CardsBase<RawData, RoundsExtra>;
  readonly correct: CardPair;
  /** In the order the wrong choices are taken; shuffled once. */
  readonly wrongBank: readonly CardPair[];
}

/** A card of the preview with its side. */
export interface PreviewCard {
  readonly card: CardsCard;
  readonly side: Side;
}

/** MainSettings::new. */
export function createMainSettings(base: CardsBase<RawData, RoundsExtra>): MainSettingsState {
  const pairs = base.pairs.get().map(([left, right]): CardPair => [cardToRaw(left), cardToRaw(right)]);
  const [correct, ...wrongBank] = base.extra.settings.random.shuffle(pairs);
  return { base, correct: correct ?? index<CardPair>([], 0), wrongBank };
}

function cardOn(pair: CardPair, side: Side): PreviewCard {
  return { card: side === "left" ? pair[0] : pair[1], side };
}

/** Reactive: top_side_signal. */
function topSide(state: MainSettingsState): Side {
  return state.base.extra.settings.swap.signal() ? "right" : "left";
}

/** Reactive: correct_signal. */
export function targetCard(state: MainSettingsState): PreviewCard {
  return cardOn(state.correct, topSide(state));
}

/** Reactive, and shuffles anew in every run: choices_signal. */
export function choiceCards(state: MainSettingsState): PreviewCard[] {
  const { nChoices, random } = state.base.extra.settings;
  const side = negateSide(topSide(state));
  const wrongCount = Math.max(nChoices.signal(), 1) - 1;
  return random.shuffle([...state.wrongBank.slice(0, wrongCount), state.correct].map((pair) => cardOn(pair, side)));
}
