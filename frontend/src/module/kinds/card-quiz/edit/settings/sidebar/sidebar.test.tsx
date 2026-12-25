import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createTestBase, type TestOptions } from "../../testing";
import { setNRounds } from "./actions";
import { SidebarSettings } from "./sidebar";
import { createSidebarSettingsState } from "../../../../../groups/cards/edit/kind/settings/sidebar/state";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(options: TestOptions) {
  const test = createTestBase(options);
  dispose = render(() => <SidebarSettings base={test.base} />, document.body);
  flush();
  return test;
}
const buttons = (): string[] => [...document.querySelectorAll('[data-component="ModuleSettingsButton"]')].map((button) => button.textContent.trim().replaceAll(/\s+/g, " "));

it.each([false, true])("offers the choices, the sides, the rounds and the time limit, Assess & Review %s", (assessReview) => {
  mount({ pairs: 8, assessReview, settings: { n_choices: 5, n_rounds: 6 } });
  expect(buttons().map((label) => label.replaceAll(/[0-9]+ ?/g, "").trim())).toEqual(["cards per page", "card position", "pages per game", "no time limit", "time limit"]);
});

it("shows the number of rounds that was kept, not the one that was asked for", () => {
  const { base } = mount({ pairs: 8, assessReview: true });
  setNRounds(createSidebarSettingsState(base), 99);
  flush();
  expect(document.body.textContent).toContain("8pages per game");
});
