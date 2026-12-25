import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPlaySettings } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { mount, unmountAll } from "../../../../../../../../ui/overlay/testing";
import { createTestBase } from "../../../testing";
import { setAttemptsLimit, setHasAttemptsLimit, setHasTimeLimit, setOrdering, setTimeLimit } from "./actions";
import { PlaySettings } from "./play-settings";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

it("saves the order on every click", () => {
  const { base, saves } = createTestBase();
  for (const ordering of ["Randomize", "Randomize", "InOrder"] as const) setOrdering(base, ordering);
  expect(saves.map(({ play_settings }) => play_settings.ordering)).toEqual(["Randomize", "Randomize", "InOrder"]);
});

it.each([
  ["n_attempts", setAttemptsLimit, setHasAttemptsLimit],
  ["time_limit", setTimeLimit, setHasTimeLimit],
] as const)("keeps the number of %s while the limit is off, and saves it when the limit is on", (field, setNumber, setLimit) => {
  const { base, saves } = createTestBase({ play_settings: { ordering: "InOrder", n_attempts: null, time_limit: null } });
  setNumber(base, 45);
  expect(saves).toHaveLength(0);
  setLimit(base, true);
  setNumber(base, 30);
  setLimit(base, false);
  setLimit(base, false);
  setLimit(base, true);
  expect(saves.map(({ play_settings }) => play_settings[field])).toEqual([45, 30, null, null, 30]);
});

it("starts from three tries and twenty seconds where nothing is saved", () => {
  const { base, last } = createTestBase({ play_settings: { ordering: "InOrder", n_attempts: null, time_limit: null } });
  setHasAttemptsLimit(base, true);
  setHasTimeLimit(base, true);
  expect(last()?.play_settings).toEqual({ ordering: "InOrder", n_attempts: 3, time_limit: 20 });
});

it("has its three lines, and marks what is chosen", () => {
  const { base } = createTestBase({ play_settings: { ordering: "Randomize", n_attempts: 1, time_limit: null } });
  mount(() => <PlaySettings state={createPlaySettings(base)} />);
  expect(document.body.textContent).toContain("Highlight correct answer...");
  expect(document.body.textContent).toContain("Would you like to set a time limit per question?");
  const buttons = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="ModuleSettingsButton"]')];
  const active = (): (string | undefined)[] => buttons().filter(({ dataset }) => "active" in dataset).map(({ dataset }) => dataset["label"]);
  expect(buttons().map(({ dataset }) => dataset["label"])).toEqual(["ask in order", "randomize", "after tries", "don't highlight", "no time limit", "Time limit per question"]);
  expect(active()).toEqual(["randomize", "after tries", "no time limit"]);
  setOrdering(base, "InOrder");
  setHasAttemptsLimit(base, false);
  setHasTimeLimit(base, true);
  flush();
  expect(active()).toEqual(["ask in order", "don't highlight", "Time limit per question"]);
});
