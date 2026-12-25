import { afterEach, expect, it, vi } from "vitest";
import { ASSESS_REVIEW_DEAL_PARAM, ASSESS_REVIEW_SEED_PARAM } from "../../../../../contract/index";
import { createRandom, seededRandom, type Random } from "../../../../../lib/random";
import { game, questionId, texts } from "./testing";
import { partnerOf } from "./state";

vi.mock("../../../../../lib/audio");

const setUrl = (search: string): void => {
  window.history.replaceState(null, "", `/${search}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
};
afterEach(() => {
  setUrl("");
  document.body.innerHTML = "";
});

/** Counts the shuffles and the lengths of their lists. */
function watched(): { random: Random; lengths: number[] } {
  const lengths: number[] = [];
  const inner = seededRandom(7);
  return { lengths, random: { ...createRandom(inner.next), shuffle: (items) => (lengths.push(items.length), inner.shuffle(items)) } };
}

it("makes two cards of every pair and knows their partners", () => {
  const base = game({ count: 3 });
  expect(texts(base)).toEqual(["a0", "b0", "a1", "b1", "a2", "b2"]);
  expect(base.cards.map(({ id, otherId, side }) => [id, otherId, side])).toEqual([
    [0, 1, "left"],
    [1, 0, "right"],
    [2, 3, "left"],
    [3, 2, "right"],
    [4, 5, "left"],
    [5, 4, "right"],
  ]);
  expect(base.pairLookup).toEqual([1, 0, 3, 2, 5, 4]);
});

it("shuffles all the pairs first and then the cards it plays", () => {
  const { random, lengths } = watched();
  const base = game({ count: 10, settings: { pairs_to_display: 4 }, random });
  expect(lengths).toEqual([10, 8]);
  for (const { id, otherId } of base.cards) expect(partnerOf(base, id)).toBe(otherId);
  const played = new Set(texts(base).map((text) => text.slice(1)));
  expect(played.size).toBe(4);
});

it("the debug fixture shuffles the pairs only", () => {
  const { random, lengths } = watched();
  const base = game({ noShuffle: true, random });
  expect(lengths).toEqual([3]);
  expect(base.cards.map(({ id }) => id)).toEqual([0, 1, 2, 3, 4, 5]);
});

it.each<[string, number, number | null, number, number]>([
  ["all pairs", 5, null, 10, 10],
  ["at most 14 pairs", 20, null, 28, 28],
  ["the setting", 5, 3, 6, 6],
  ["a setting over 14", 20, 16, 28, 28],
  ["a setting over the pairs there are", 2, 5, 4, 4],
  ["all pairs for a saved 0", 5, 0, 10, 10],
])("plays %s", (_name, count, display, cards, lookup) => {
  const base = game({ count, settings: { pairs_to_display: display } });
  expect(base.cards).toHaveLength(cards);
  expect(base.pairLookup).toHaveLength(lookup);
});

it("plays exactly the dealt pairs of an Assess & Review JIG, whatever the setting", () => {
  setUrl(`?${ASSESS_REVIEW_DEAL_PARAM}=${questionId(3)},${questionId(1)}&${ASSESS_REVIEW_SEED_PARAM}=1`);
  const base = game({ count: 5, questionIds: [0, 1, 2, 3, 4].map(questionId), settings: { pairs_to_display: 4 } });
  expect(texts(base)).toEqual(["a3", "b3", "a1", "b1"]);
});

it("does not change the module data", () => {
  const { random } = watched();
  const base = game({ count: 3, random });
  expect(base.instructions).toEqual({ text: null, audio: null });
  expect(base.getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: null });
  expect(game({ settings: { time_limit: 20 } }).getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: 20 });
});

it("only the end of the feedback moves on", () => {
  const base = game();
  base.handleModuleAssistEnded?.("Instructions");
  expect(base.playPhase.get()).toBe("Init");
  base.handleModuleAssistEnded?.("Feedback");
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});
