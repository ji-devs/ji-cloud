// What the user does to one card: its text, its image, its audio, its selection.
//
// Owns: components/src/module/_groups/cards/edit/main/pair/card/actions.rs (delete_pair is actions.ts deletePair).
// Consumers: ./card.tsx.
// Cases: card.test.tsx.
import type { CardContent, CardsCard, Image } from "../../../../../../../contract/index";
import { unwrapJi } from "../../../../../../../lib/crash";
import { negateSide } from "../../../../lookup";
import { replacePair } from "../../../actions";
import { getContent, imageOf, textOf, type CardsRawData } from "../../../state";
import { pairIndex, type MainCard } from "./state";

/** with_pair: the card and the other one of the pair now at this card's place, seen from this card's side. */
function cardsAt<T>(pairs: readonly (readonly [T, T])[], at: number, side: "left" | "right"): readonly [T, T] {
  const [left, right] = unwrapJi(pairs[at]);
  return side === "left" ? [left, right] : [right, left];
}

function pushCards<RawData extends CardsRawData, Extra>(
  state: MainCard<RawData, Extra>,
  at: number,
  change: (card: CardsCard, other: CardsCard) => void,
): void {
  state.base.history.pushModify((raw) => {
    const content = getContent(raw);
    if (content !== undefined) change(...cardsAt(content.pairs, at, state.side));
  });
}

/** The field was left. In Duplicate mode the other card gets the text too. An unchanged text is not saved again. */
export function replaceCardText<RawData extends CardsRawData, Extra>(state: MainCard<RawData, Extra>, text: string): void {
  const { base, side } = state;
  const at = pairIndex(state);
  const isDuplicate = base.mode === "Duplicate";
  const [card, other] = cardsAt(base.pairs.get(), at, side);
  if (isDuplicate) textOf(other).setNeq(text);
  textOf(card).setNeq(text);
  const content: CardContent = { Text: text };
  base.history.maybePushModify((raw) => {
    const saved = getContent(raw);
    if (saved === undefined) return undefined;
    const [rawCard, rawOther] = cardsAt(saved.pairs, at, side);
    const changed = isDuplicate ? [rawCard, rawOther] : [rawCard];
    if (changed.every(({ card_content }) => "Text" in card_content && card_content.Text === text)) return undefined;
    for (const card of changed) card.card_content = content;
    return raw;
  });
}

/** `null` removes the image. */
export function replaceCardImage<RawData extends CardsRawData, Extra>(state: MainCard<RawData, Extra>, image: Image | null): void {
  const at = pairIndex(state);
  imageOf(cardsAt(state.base.pairs.get(), at, state.side)[0]).set(image);
  pushCards(state, at, (rawCard) => {
    rawCard.card_content = { Image: image };
  });
}

export function removeCardAudio<RawData extends CardsRawData, Extra>(state: MainCard<RawData, Extra>): void {
  replacePair(state.base, pairIndex(state), ([left, right]) =>
    state.side === "left" ? [{ ...left, audio: null }, right] : [left, { ...right, audio: null }],
  );
}

export function closeMenu<RawData extends CardsRawData, Extra>(state: MainCard<RawData, Extra>): void {
  state.menuOpen.setNeq(false);
  state.menuContainer.setNeq(null);
}

/**
 * Selects or deselects this card, only in the content step: nothing selected, selects it; it alone, deselects it; the
 * other card of the pair, selects both; both, leaves the other; a card of another pair, deselects that one.
 */
export function toggleSelection<RawData extends CardsRawData, Extra>(state: MainCard<RawData, Extra>): void {
  if (state.step !== "One") return;
  const { base, side } = state;
  const at = pairIndex(state);
  const selection = base.selectedPair.get();
  if (selection === null) {
    base.selectedPair.set({ index: at, side: { one: side } });
  } else if (selection.index !== at) {
    base.selectedPair.set(null);
  } else if (selection.side === "both") {
    base.selectedPair.set({ index: at, side: { one: negateSide(side) } });
  } else {
    base.selectedPair.set(selection.side.one === side ? null : { index: at, side: "both" });
  }
}
