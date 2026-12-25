// Which cards a student can't tell apart, so that a module with the same word twice takes either as the right answer.
//
// Consumers: the players of card-quiz, matching and memory. Cases: same-card.test.ts.
import type { CardPair, CardsCard } from "../../../../contract/index";

/** Whether both cards show the same. The same picture, or a text without a word such as "?", may stand for different sounds. */
export function isSameCard(a: CardsCard, b: CardsCard): boolean {
  const [first, second] = [a.card_content, b.card_content];
  const isSameSound = a.audio?.id === b.audio?.id;
  if ("Text" in first && "Text" in second) {
    const text = first.Text.trim();
    return text !== "" && text === second.Text.trim() && (isSameSound || /[\p{L}\p{N}]/u.test(text));
  }
  if (!("Image" in first && "Image" in second) || first.Image === null || second.Image === null) return false;
  return first.Image.id === second.Image.id && first.Image.lib === second.Image.lib && isSameSound;
}

/** Whether the second cards of the two pairs can change places without a pair becoming wrong. */
export function areExchangeable(a: CardPair, b: CardPair): boolean {
  return isSameCard(a[0], b[0]) || isSameCard(a[1], b[1]);
}
