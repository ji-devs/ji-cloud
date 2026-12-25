import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ASSESS_REVIEW_DEAL_PARAM } from "../../../../../contract/index";
import { createRandom, seededRandom, type Random } from "../../../../../lib/random";
import { next } from "./game/actions";
import { groupDealtPairs } from "./state";
import { gameOf, JIG, play, questionId, round } from "./testing";

vi.mock("../../../../../lib/audio");

let sent: unknown[] = [];
const deal = (...ids: string[]): void => {
  window.history.replaceState(null, "", `/?${ASSESS_REVIEW_DEAL_PARAM}=${ids.join(",")}`);
  window.dispatchEvent(new PopStateEvent("popstate"));
};
beforeEach(() => {
  sent = [];
  vi.spyOn(window, "postMessage").mockImplementation((message: { data: unknown }) => {
    sent.push(message.data);
  });
});
afterEach(() => {
  window.history.replaceState(null, "", "/");
  window.dispatchEvent(new PopStateEvent("popstate"));
});

/** Counts the shuffles and the lengths of their lists. */
function watched(): { random: Random; lengths: number[] } {
  const lengths: number[] = [];
  const inner = seededRandom(7);
  return { lengths, random: { ...createRandom(inner.next), shuffle: (items) => (lengths.push(items.length), inner.shuffle(items)) } };
}
const sorted = (ids: readonly number[]): number[] => [...ids].sort((a, b) => a - b);
const ids = (count: number): string[] => Array.from({ length: count }, (_, n) => questionId(n));

it.each<[string, number[], number, number[][]]>([
  ["full rounds in the order of the deal", [6, 1, 4, 0, 7, 2], 4, [[6, 1, 4, 0], [7, 2]]],
  ["a last pair alone, which gets the one before it", [0, 1, 2, 3, 4], 4, [[0, 1, 2], [3, 4]]],
  ["a single pair", [5], 4, [[5]]],
  ["one card a round: the round before the last is empty", [0, 1], 1, [[], [0, 1]]],
  ["one card a round, three pairs", [0, 1, 2], 1, [[0], [], [1, 2]]],
  ["no cards a round, as one", [0, 1, 2], 0, [[0], [], [1, 2]]],
  ["nothing", [], 4, []],
])("groups %s", (_name, dealt, size, groups) => {
  expect(groupDealtPairs(dealt, size)).toEqual(groups);
});

it("draws the deck, then for a round the others, the round, the top row and the bottom row", () => {
  const { random, lengths } = watched();
  const base = play({ count: 5, random });
  expect(lengths).toEqual([5, 4, 3, 3, 3]);
  const { top, bottom } = round(base);
  expect(new Set(top).size).toBe(3);
  expect(sorted(bottom)).toEqual(sorted(top));
  // Only the target leaves the deck.
  expect([gameOf(base).remaining.length, gameOf(base).used.length]).toEqual([4, 1]);
});

it("aims at every pair once before the deck is shuffled again", () => {
  const base = play({ count: 3, settings: { n_choices: 2, n_rounds: 4 }, random: seededRandom(3) });
  const game = gameOf(base);
  next(game);
  next(game);
  expect([game.remaining.length, sorted(game.used.map(({ id }) => id))]).toEqual([0, [0, 1, 2]]);
  next(game);
  expect([game.remaining.length, game.used.length, game.roundsPlayed]).toEqual([2, 1, 4]);
  expect(base.playReport.rounds.map((report) => report.size)).toEqual([2, 2, 2, 2]);
});

it("shows at most the pairs there are, and the right cards on top when swapped", () => {
  const base = play({ count: 2, settings: { n_choices: 6, swap: true } });
  const current = gameOf(base).current.get();
  expect(current?.top.map(({ side, card, other }) => [side, card.card_content, other.card_content])).toEqual([
    ["right", { Text: "b0" }, { Text: "a0" }],
    ["right", { Text: "b1" }, { Text: "a1" }],
  ]);
  expect(current?.bottom.map(({ side, card }) => [side, card.card_content])).toEqual([["left", { Text: "a0" }], ["left", { Text: "a1" }]]);
});

it("ends a play without rounds at once, with an empty report, and keeps the empty board", () => {
  const base = play({ settings: { n_rounds: 0 } });
  expect(sent).toEqual([{ AddCodeSessionInfo: { Matching: { stable_module_id: JIG, rounds: [] } } }]);
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
  expect([base.phase.get().kind, gameOf(base).current.get()]).toEqual(["Playing", undefined]);
});

it("plays the dealt pairs only, in as many rounds as they need, and draws for the rows alone", () => {
  deal(questionId(6), questionId(1), questionId(4), "x", questionId(99));
  const { random, lengths } = watched();
  const base = play({ count: 8, questionIds: ids(8), settings: { n_choices: 2, n_rounds: 5 }, random });
  // The deck, then the two rows.
  expect(lengths).toEqual([8, 1, 1]);
  expect([base.settings.n_rounds, round(base).top]).toEqual([2, [6]]);
  next(gameOf(base));
  expect(sorted(round(base).top)).toEqual([1, 4]);
  expect(base.playReport.rounds.map((report) => [...report].sort(([a], [b]) => a - b))).toEqual([
    [[6, { failed_tries: 0, question_id: questionId(6) }]],
    [[1, { failed_tries: 0, question_id: questionId(1) }], [4, { failed_tries: 0, question_id: questionId(4) }]],
  ]);
});

it("leaves question ids out of the report of a module without them", () => {
  expect([...(play().playReport.rounds[0]?.values() ?? [])]).toEqual([{ failed_tries: 0 }, { failed_tries: 0 }, { failed_tries: 0 }]);
});

it("ends at once when only unknown ids are dealt, and crashes on an id without a pair", () => {
  deal(questionId(99));
  expect(play({ count: 4, questionIds: ids(4) }).playReport.rounds).toEqual([]);
  expect(sent).toHaveLength(1);
  deal(questionId(4));
  expect(() => play({ count: 4, questionIds: ids(5) })).toThrow();
});

it("only the end of the feedback moves on", () => {
  const base = play();
  base.handleModuleAssistEnded?.("Instructions");
  expect([base.playPhase.get(), base.phase.get().kind]).toEqual(["Init", "Playing"]);
  base.handleModuleAssistEnded?.("Feedback");
  expect([base.playPhase.get(), base.phase.get().kind]).toEqual([{ Ending: "Next" }, "Ending"]);
});

it("hands the time limit to the JIG player", () => {
  expect(play({ settings: { time_limit: 30 } }).getModuleConfig?.()).toEqual({ navigation_handler: "Player", timer: 30 });
});
