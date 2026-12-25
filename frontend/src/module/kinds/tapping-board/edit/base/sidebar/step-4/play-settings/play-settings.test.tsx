import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPlaySettings } from "../../../../../../../groups/design/edit/kind/base/sidebar/step-4/play-settings/state";
import { mount, unmountAll } from "../../../../../../../../ui/overlay/testing";
import { createTestBase } from "../../../testing";
import { setHint, setNext } from "./actions";
import { PlaySettings } from "./play-settings";

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

it("saves the hint and the end on every click, also when nothing changes", () => {
  const { base, saves } = createTestBase();
  setHint(base, "Highlight");
  setHint(base, "Highlight");
  setNext(base, "SelectAll");
  setNext(base, "Continue");
  expect(saves.map(({ play_settings: { hint, next } }) => [hint, next])).toEqual([
    ["Highlight", "Continue"],
    ["Highlight", "Continue"],
    ["Highlight", "SelectAll"],
    ["Highlight", "Continue"],
  ]);
});

it("has a line for the highlight and one for the end, and marks what is chosen", () => {
  const { base, last } = createTestBase({ play_settings: { hint: "Highlight", next: "Continue" } });
  mount(() => <PlaySettings state={createPlaySettings(base)} />);
  const buttons = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="ModuleSettingsButton"]')];
  const active = (): boolean[] => buttons().map(({ dataset }) => "active" in dataset);
  expect(active()).toEqual([false, true, true, false]);
  buttons()[0]?.click();
  buttons()[3]?.click();
  flush();
  expect(active()).toEqual([true, false, false, true]);
  expect(last()?.play_settings).toEqual({ hint: "None", next: "SelectAll" });
});
