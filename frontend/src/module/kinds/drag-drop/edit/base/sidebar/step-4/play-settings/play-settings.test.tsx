import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPlaySettings } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { mount, unmountAll } from "../../../../../../../../ui/overlay/testing";
import { createTestBase } from "../../../testing";
import { setHasTimeLimit, setHint, setTimeLimit } from "./actions";
import { PlaySettings } from "./play-settings";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

it("saves the hint on every click", () => {
  const { base, saves } = createTestBase();
  for (const hint of ["Highlight", "Highlight", "None"] as const) setHint(base, hint);
  expect(saves.map(({ play_settings }) => play_settings.hint)).toEqual(["Highlight", "Highlight", "None"]);
});

it("keeps the number while the limit is off, and saves it when the limit is on", () => {
  const { base, saves } = createTestBase();
  setTimeLimit(base, 45);
  expect(saves).toHaveLength(0);
  setHasTimeLimit(base, true);
  setTimeLimit(base, 30);
  setHasTimeLimit(base, false);
  setHasTimeLimit(base, false);
  expect(saves.map(({ play_settings }) => play_settings.time_limit)).toEqual([45, 30, null, null]);
  expect(base.playSettings.timeLimit.get()).toBe(30);
});

it("has a line for the highlight and one for the time limit, and marks what is chosen", () => {
  const { base } = createTestBase({ play_settings: { hint: "Highlight", time_limit: null } });
  mount(() => <PlaySettings state={createPlaySettings(base)} />);
  expect(document.body.textContent).toContain("Highlight area to drop items:");
  const active = (): (string | undefined)[] =>
    [...document.querySelectorAll<HTMLElement>('[data-component="ModuleSettingsButton"]')].filter(({ dataset }) => "active" in dataset).map(({ dataset }) => dataset["label"]);
  expect(active()).toEqual(["highlight at start", "no time limit"]);
  setHint(base, "None");
  setHasTimeLimit(base, true);
  flush();
  expect(active()).toEqual(["don't highlight", "time limit"]);
});
