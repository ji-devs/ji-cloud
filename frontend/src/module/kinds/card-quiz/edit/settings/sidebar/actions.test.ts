import { expect, it } from "vitest";
import { createSidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";
import { createTestBase, type TestOptions } from "../../testing";
import { setHasTimeLimit, setNChoices, setNRounds, setTimeLimit, toggleSwap } from "./actions";

function setup(options: TestOptions = {}) {
  const { base, saved } = createTestBase(options);
  return { base, saved, state: createSidebarSettingsState(base) };
}

it("saves every change of the choices and the sides, also an equal number", () => {
  const { state, saved } = setup();
  setNChoices(state, 5);
  setNChoices(state, 5);
  toggleSwap(state);
  toggleSwap(state);
  expect(saved.map(({ n_choices, swap }) => [n_choices, swap])).toEqual([[5, false], [5, false], [5, true], [5, false]]);
});

it("keeps any number of rounds in an ordinary JIG, zero included", () => {
  const { state, saved } = setup();
  setNRounds(state, 0);
  setNRounds(state, 99);
  expect(saved.map(({ n_rounds }) => n_rounds)).toEqual([0, 99]);
});

it("keeps the rounds of an Assess & Review activity between four and the pairs of the bank, and the choices apart", () => {
  const { base, state, saved } = setup({ pairs: 8, assessReview: true });
  for (const rounds of [0, 3, 20, 5]) setNRounds(state, rounds);
  expect(saved.map(({ n_rounds }) => n_rounds)).toEqual([4, 4, 8, 5]);
  expect([state.settings.nRounds.get(), base.perPlay.get()]).toEqual([5, 5]);
  setNChoices(state, 6);
  expect([saved.at(-1)?.n_choices, base.perPlay.get()]).toEqual([6, 5]);
});

it("offers 20 for the time limit and saves it only while it is on", () => {
  const { state, saved } = setup();
  setTimeLimit(state, 50);
  expect(saved).toEqual([]);
  setHasTimeLimit(state, true);
  setTimeLimit(state, 40);
  setHasTimeLimit(state, false);
  expect(saved.map(({ time_limit }) => time_limit)).toEqual([50, 40, null]);
  const fresh = setup();
  setHasTimeLimit(fresh.state, true);
  expect(fresh.saved[0]?.time_limit).toBe(20);
});
