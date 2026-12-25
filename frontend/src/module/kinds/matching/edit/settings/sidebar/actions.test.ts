import { expect, it } from "vitest";
import { createSidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";
import { createMatchingBase, type TestOptions } from "../../testing";
import { setHasTimeLimit, setNChoices, setNRounds, setTimeLimit, toggleSwap } from "./actions";

function setup(options: TestOptions) {
  const { base, saved } = createMatchingBase(options);
  const state = createSidebarSettingsState(base);
  return { state, settings: state.settings, saved };
}

it("saves the time limit only while it is on, 20 seconds at first", () => {
  const { state, settings, saved } = setup({ count: 3 });
  expect([settings.timeLimit.get(), settings.hasTimeLimit.get()]).toEqual([20, false]);
  setHasTimeLimit(state, true);
  setTimeLimit(state, 6);
  setHasTimeLimit(state, false);
  setTimeLimit(state, 7);
  setHasTimeLimit(state, true);
  expect(saved().map((value) => value?.time_limit)).toEqual([20, 6, null, 7]);
});

it("saves the side, the pairs of a round and any number of rounds as they are", () => {
  const { state, settings, saved } = setup({ count: 3 });
  toggleSwap(state);
  setNChoices(state, 6);
  setNRounds(state, 0);
  setNRounds(state, 99);
  expect(saved()).toEqual([
    { n_choices: 3, swap: true, n_rounds: 1, time_limit: null },
    { n_choices: 6, swap: true, n_rounds: 1, time_limit: null },
    { n_choices: 6, swap: true, n_rounds: 0, time_limit: null },
    { n_choices: 6, swap: true, n_rounds: 99, time_limit: null },
  ]);
  expect([settings.swap.get(), settings.nChoices.get(), settings.nRounds.get()]).toEqual([true, 6, 99]);
});

it.each<[string, number, number, number]>([
  ["no round", 8, 0, 1],
  ["more rounds than the bank has pairs", 8, 99, 2],
  ["a bank that is no multiple of four", 10, 3, 2],
  ["a bank of three pairs", 3, 5, 0],
  ["a number over the old type", 8, 0xffff_ffff, 2],
])("clamps the rounds of an Assess & Review activity: %s", (_name, count, typed, rounds) => {
  const { state, settings, saved } = setup({ count, assessReview: true, settings: { n_choices: 4 } });
  setNRounds(state, typed);
  expect([settings.nRounds.get(), saved()]).toEqual([rounds, [{ n_choices: 4, swap: false, n_rounds: rounds, time_limit: null }]]);
});

it("keeps the pairs of a round of an Assess & Review activity", () => {
  const { state, settings, saved } = setup({ count: 8, assessReview: true, settings: { n_choices: 4 } });
  setNChoices(state, 2);
  expect([settings.nChoices.get(), saved()]).toEqual([4, []]);
});
