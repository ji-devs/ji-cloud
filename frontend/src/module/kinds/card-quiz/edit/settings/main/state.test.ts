import { flush } from "solid-js";
import { expect, it } from "vitest";
import { seededRandom } from "../../../../../../lib/random";
import { createTestBase, type TestOptions } from "../../testing";
import { choiceCards, createMainSettings, targetCard, type PreviewCard } from "./state";

const text = ({ card, side }: PreviewCard): string => `${side} ${"Text" in card.card_content ? card.card_content.Text : "image"}`;
const setup = (options: TestOptions) => createMainSettings(createTestBase(options).base);

it("asks the first pair, whatever the random source gives", () => {
  for (const seed of [1, 2, 3]) {
    const state = setup({ random: seededRandom(seed) });
    expect(text(targetCard(state))).toBe("left a0");
    expect(state.wrongBank).toHaveLength(3);
    expect(choiceCards(state).map(text)).toContain("right b0");
  }
});

it.each([
  [3, ["right b1", "right b2", "right b0"]],
  [1, ["right b0"]],
  // A stored 0 is taken as 1 here, unlike in the player.
  [0, ["right b0"]],
  [6, ["right b1", "right b2", "right b3", "right b0"]],
])("with %i choices shows %o", (n_choices, expected) => {
  expect(choiceCards(setup({ settings: { n_choices } })).map(text)).toEqual(expected);
});

it("swaps the sides", () => {
  const state = setup({ settings: { n_choices: 2, swap: true } });
  expect([text(targetCard(state)), ...choiceCards(state).map(text)]).toEqual(["right b0", "left a1", "left a0"]);
});

it("takes the wrong choices in one order and mixes the choices anew every time", () => {
  const state = setup({ pairs: 14, settings: { n_choices: 5 }, random: seededRandom(5) });
  const runs = Array.from({ length: 6 }, () => choiceCards(state).map(text));
  expect(new Set(runs.map((run) => [...run].sort().join())).size).toBe(1);
  expect(new Set(runs.map((run) => run.join())).size).toBeGreaterThan(1);
  state.base.extra.settings.nChoices.set(2);
  flush();
  const wrong = choiceCards(state).map(text).filter((choice) => choice !== "right b0");
  expect(runs[0]).toEqual(expect.arrayContaining(wrong));
});
