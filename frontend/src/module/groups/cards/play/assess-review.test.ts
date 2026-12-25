import { afterEach, expect, it } from "vitest";
import type { CardPair } from "../../../../contract/index";
import { ASSESS_REVIEW_DEAL_PARAM, ASSESS_REVIEW_SEED_PARAM } from "../../../../contract/index";
import { answerKey, dealtPairIndices, indicesFor, questionId } from "./assess-review";

const id = (n: number): string => `00000000-0000-4000-8000-00000000000${n}`;
const setUrl = (search: string): void => {
  window.history.replaceState(null, "", `/${search}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
};
afterEach(() => setUrl(""));

it("gives the dealt pairs in deal order and ignores ids the module does not have", () => {
  expect(indicesFor([id(3), id(9), id(1)], [id(1), id(2), id(3)])).toEqual([2, 0]);
  expect(indicesFor([id(1)], [])).toEqual([]);
});

it("reads the deal of the URL; no deal is undefined, not empty", () => {
  setUrl("");
  const pair: CardPair = [{ audio: null, card_content: { Text: "a" } }, { audio: null, card_content: { Text: "b" } }];
  expect(dealtPairIndices([id(1)], [pair])).toBeUndefined();
  setUrl(`?${ASSESS_REVIEW_DEAL_PARAM}=${id(2)}&${ASSESS_REVIEW_SEED_PARAM}=5`);
  expect(dealtPairIndices([id(1), id(2)], [pair, pair])).toEqual([1]);
  // An id that has no pair.
  expect(dealtPairIndices([id(1), id(2)], [pair])).toEqual([]);
});

it("compares answers trimmed and lowercased; an image has no key", () => {
  const pair = (content: CardPair[1]["card_content"]): CardPair => [
    { audio: null, card_content: { Text: "q" } },
    { audio: null, card_content: content },
  ];
  expect(answerKey(pair({ Text: "\u00a0 Moon\n" }))).toBe("moon");
  expect(answerKey(pair({ Image: null }))).toBeUndefined();
  expect(questionId([id(1)], 1)).toBeUndefined();
});
