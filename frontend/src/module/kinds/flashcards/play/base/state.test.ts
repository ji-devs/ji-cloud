import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { seededRandom } from "../../../../../lib/random";
import { next } from "./game/actions";
import { createTestBase, createTestGame, questionId, setDeal, textOf, type GameOptions } from "./testing";

vi.mock("../../../../../lib/audio");

beforeEach(() => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  setDeal();
  document.body.innerHTML = "";
});

/** The face-up card of every pair until the end. */
function played(options: GameOptions): string[] {
  const { base, game } = createTestGame(options);
  const seen: string[] = [];
  while (base.phase.get().kind === "Playing" && seen.length < 50) {
    seen.push(textOf(game.current.get().card));
    next(game);
  }
  return seen;
}

it("the second card of a pair is face up, or the first one with the swap", () => {
  const { card, other, side } = createTestGame().game.current.get();
  expect([textOf(card), textOf(other), side]).toEqual(["b2", "a2", "right"]);
  const swapped = createTestGame({ settings: { swap: true } }).game.current.get();
  expect([textOf(swapped.card), textOf(swapped.other), swapped.side]).toEqual(["a2", "b2", "left"]);
});

it.each([
  [null, 3],
  [2, 2],
  [99, 3],
  [0, 3],
])("with %o pairs to view, %i of three are played", (view_pairs, expected) => {
  const seen = played({ settings: { view_pairs } });
  expect([seen.length, new Set(seen).size]).toEqual([expected, expected]);
});

it("shuffles all the pairs once", () => {
  const orders = Array.from({ length: 10 }, (_, seed) => played({ count: 5, random: seededRandom(seed) }));
  for (const order of orders) expect([...order].sort()).toEqual(["b0", "b1", "b2", "b3", "b4"]);
  expect(new Set(orders.map((order) => order.join())).size).toBeGreaterThan(1);
});

it("without a pair it ends as the play begins", () => {
  const { base } = createTestBase({ count: 0 });
  expect(base.phase.get().kind).toBe("Init");
  base.play?.();
  expect(base.playPhase.get()).toEqual({ Ending: "Next" });
});

it("plays exactly the dealt pairs, whatever number the settings have, in shuffled order", () => {
  setDeal([questionId(6), questionId(77), questionId(1), questionId(4)]);
  const orders = Array.from({ length: 10 }, (_, seed) => played({ count: 8, withQuestions: true, settings: { view_pairs: 2 }, random: seededRandom(seed) }));
  for (const order of orders) expect([...order].sort()).toEqual(["b1", "b4", "b6"]);
  expect(new Set(orders.map((order) => order.join())).size).toBeGreaterThan(1);
});

it("a deal of no question the module knows crashes, and an empty one is an ordinary play", () => {
  setDeal([questionId(77)]);
  expect(() => createTestGame({ withQuestions: true })).toThrow();
  setDeal([]);
  expect(played({ count: 8, withQuestions: true, settings: { view_pairs: 5 } })).toHaveLength(5);
});

it("a dealt question without a pair is left out", () => {
  setDeal([questionId(1), questionId(2)]);
  const { base } = createTestGame({ count: 3, withQuestions: true });
  expect([base.rawPairs.length, base.settings.view_pairs]).toEqual([2, 2]);
});

it("the end of the feedback ends the game, the end of the instructions does not", () => {
  const { base } = createTestGame();
  base.handleModuleAssistEnded?.("Instructions");
  expect([base.phase.get().kind, base.playPhase.get()]).toEqual(["Playing", "Init"]);
  base.handleModuleAssistEnded?.("Feedback");
  expect([base.phase.get().kind, base.playPhase.get()]).toEqual(["Ending", { Ending: "Next" }]);
});
