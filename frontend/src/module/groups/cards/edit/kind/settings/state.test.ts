import { expect, test } from "vitest";
import { newCardsBaseContent } from "../../../../../../lib/module-body/cards";
import { createRoundsExtra, type RoundsRawData } from "./state";

function raw(time_limit: number | null): RoundsRawData {
  return { content: { base: newCardsBaseContent("Lettering", "Chalkboard"), player_settings: { n_choices: 4, swap: true, n_rounds: 7, time_limit } } };
}

test("a module without a time limit offers the kind's default with the limit off", () => {
  const { settings } = createRoundsExtra(raw(null), 20);
  expect([settings.nChoices.get(), settings.swap.get(), settings.nRounds.get(), settings.timeLimit.get(), settings.hasTimeLimit.get()]).toEqual([4, true, 7, 20, false]);
});

test("a stored time limit is on, zero included", () => {
  const { settings } = createRoundsExtra(raw(0), 20);
  expect([settings.timeLimit.get(), settings.hasTimeLimit.get()]).toEqual([0, true]);
});
