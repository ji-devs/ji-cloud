import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { seededRandom } from "../../../../../../lib/random";
import { createTestGame, questionId, setDeal, textOf, type GameOptions } from "../testing";
import { next } from "./actions";
import type { Round } from "./state";

vi.mock("../../../../../../lib/audio");
const env = vi.hoisted(() => ({ mode: "trap" as "trap" | "overlay" }));
vi.mock(import("../../../../../../lib/env"), async (original) => {
  const actual = await original();
  return Object.defineProperty({ ...actual }, "PANIC_MODE", { get: () => env.mode });
});

beforeEach(() => {
  vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  env.mode = "trap";
  setDeal();
  document.body.innerHTML = "";
});

const show = (round: Round | undefined): [string, string[]] => [round === undefined ? "" : textOf(round.target), (round?.others ?? []).map(textOf)];
function rounds(options: GameOptions, count: number): [string, string[]][] {
  const { game } = createTestGame(options);
  const seen = [show(game.current.get())];
  for (let n = 1; n < count; n++) {
    next(game);
    seen.push(show(game.current.get()));
  }
  return seen;
}

it("asks every pair of the deck once, with choices from the whole deck, and then deals again", () => {
  expect(rounds({ count: 3, settings: { n_rounds: 4 } }, 4)).toEqual([
    ["a2", ["b0", "b1", "b2"]],
    ["a1", ["b0", "b2", "b1"]],
    ["a0", ["b2", "b1", "b0"]],
    ["a2", ["b0", "b1", "b2"]],
  ]);
});

it("shows the left cards as choices when the sides are swapped", () => {
  const { game } = createTestGame({ count: 2, settings: { swap: true } });
  expect([game.current.get()?.side, ...show(game.current.get())]).toEqual(["right", "b1", ["a0", "a1"]]);
});

it("shuffles the deck, then for every round the wrong choices and all of the choices", () => {
  const lengths: number[] = [];
  const inner = seededRandom(3);
  const random = { ...inner, shuffle: <T,>(items: T[]) => (lengths.push(items.length), inner.shuffle(items)) };
  const { game } = createTestGame({ count: 5, settings: { n_choices: 3 }, random });
  next(game);
  expect(lengths).toEqual([5, 4, 3, 4, 3]);
});

it.each([
  [6, 4],
  [1, 1],
  // Taking one off zero wraps around in the release build.
  [0, 4],
])("a setting of %i choices shows %i of the four pairs", (n_choices, expected) => {
  expect(createTestGame({ settings: { n_choices } }).game.current.get()?.others).toHaveLength(expected);
});

it("crashes on zero choices in the local build", () => {
  env.mode = "overlay";
  expect(() => createTestGame({ settings: { n_choices: 0 } })).toThrow("attempt to subtract with overflow");
});

it("crashes without pairs, unless there are no rounds either", () => {
  expect(() => createTestGame({ count: 0 })).toThrow();
  expect(createTestGame({ count: 0, settings: { n_rounds: 0 } }).game.current.get()).toBeUndefined();
});

it("asks the dealt pairs in deal order whatever the random source gives, with choices from every pair", () => {
  setDeal(questionId(6), questionId(1), questionId(4));
  for (const seed of [1, 2, 3]) {
    const seen = rounds({ count: 8, withQuestions: true, settings: { n_choices: 4, n_rounds: 9 }, random: seededRandom(seed) }, 3);
    expect(seen.map(([target]) => target)).toEqual(["a6", "a1", "a4"]);
    for (const [target, choices] of seen) expect([new Set(choices).size, choices.includes(target.replace("a", "b"))]).toEqual([4, true]);
  }
  const chosen = Array.from({ length: 20 }, (_, seed) => rounds({ count: 8, withQuestions: true, settings: { n_choices: 4 }, random: seededRandom(seed) }, 1)[0]?.[1] ?? []);
  expect(new Set(chosen.flat()).size).toBe(8);
});

it("a dealt round leaves out the wrong choices with the answer of the target; an ordinary one does not", () => {
  const answers = ["Dog", " dog ", "cat", "DOG", "bird"];
  setDeal(questionId(0));
  expect(rounds({ answers, withQuestions: true, settings: { n_choices: 6 } }, 1)[0]?.[1]).toEqual(["cat", "bird", "Dog"]);
  setDeal();
  expect(rounds({ answers, withQuestions: true, settings: { n_choices: 6 } }, 1)[0]?.[1]).toHaveLength(5);
});
