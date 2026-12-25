import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deletePair } from "../../../../../groups/cards/edit/actions";
import { createTestBase, type TestOptions } from "../../testing";
import { SidebarSettings } from "./sidebar";

let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(options: TestOptions = {}) {
  const test = createTestBase(options);
  dispose = render(() => <SidebarSettings base={test.base} />, document.body);
  flush();
  return test;
}
const buttons = (): string[] => [...document.querySelectorAll('[data-component="ModuleSettingsButton"]')].map((button) => button.textContent.trim().replaceAll(/\s+/g, " "));

it("an Assess & Review activity has no button for all the pairs", () => {
  mount();
  const ordinary = buttons();
  dispose?.();
  document.body.innerHTML = "";
  mount({ assessReview: true });
  expect([ordinary.length, buttons().length]).toEqual([5, 4]);
  expect(ordinary.filter((label) => !buttons().includes(label))).toEqual([ordinary[3]]);
});

it("offers a module with fewer than four pairs all of them, and saves that number on the click", () => {
  const { base, saved } = mount({ pairs: 3 });
  expect(saved).toEqual([]);
  expect([base.extra.settings.viewAll.get(), base.extra.settings.viewPairs.get()]).toEqual([true, 3]);
  document.querySelectorAll('[data-component="ModuleSettingsButton"]')[4]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(saved.map(({ view_pairs }) => view_pairs)).toEqual([3]);
});

it("lowers the number with the pairs, and saves nothing while it fits", () => {
  const { base, saved } = mount({ pairs: 5, settings: { view_pairs: 4 } });
  expect(saved).toEqual([]);
  deletePair(base, 0);
  flush();
  expect(saved.map(({ view_pairs }) => view_pairs)).toEqual([4]);
  deletePair(base, 0);
  flush();
  expect(saved.at(-1)?.view_pairs).toBe(3);
});
