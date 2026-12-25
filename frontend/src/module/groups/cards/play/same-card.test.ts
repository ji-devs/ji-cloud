import { expect, it } from "vitest";
import type { CardsCard } from "../../../../contract/index";
import { areExchangeable, isSameCard } from "./same-card";

const text = (Text: string, sound?: string): CardsCard => ({ audio: sound === undefined ? null : { id: sound, lib: "User" }, card_content: { Text } });
const image = (id: string | null, sound?: string): CardsCard => ({ ...text("", sound), card_content: { Image: id === null ? null : { id, lib: "Global", kind: "png" } } });

it.each<[string, CardsCard, CardsCard, boolean]>([
  ["the same word", text("cat "), text("cat"), true],
  ["the same word, recorded twice", text("cat", "1"), text("cat", "2"), true],
  ["another word", text("cat"), text("dog"), false],
  ["a capital", text("a"), text("A"), false],
  ["empty cards", text(" "), text(""), false],
  ["a sign with two sounds", text("?", "1"), text("?", "2"), false],
  ["the same picture", image("1"), image("1"), true],
  ["one icon with two sounds", image("1", "1"), image("1", "2"), false],
  ["missing pictures", image(null), image(null), false],
  ["a word and a picture", text("1"), image("1"), false],
])("%s", (_name, a, b, same) => {
  expect(isSameCard(a, b)).toBe(same);
});

it("pairs with one card in common can exchange the other", () => {
  expect(areExchangeable([text("big"), text("large")], [text("big"), text("huge")])).toBe(true);
  expect(areExchangeable([text("ball"), text("b")], [text("bat"), text("b")])).toBe(true);
  expect(areExchangeable([text("big"), text("large")], [text("large"), text("big")])).toBe(false);
});
