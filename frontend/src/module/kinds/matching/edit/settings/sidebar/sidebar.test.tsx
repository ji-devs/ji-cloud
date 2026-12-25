import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMatchingBase } from "../../testing";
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

function mount(assessReview: boolean): { labels: (string | undefined)[]; shown: () => (string | undefined)[]; click: (label: string) => void } {
  const { base } = createMatchingBase({ count: 8, assessReview, settings: { n_choices: 4 } });
  dispose = render(() => <SidebarSettings base={base} />, document.body);
  flush();
  const buttons = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="moduleEditor.settingsButton"]')];
  return {
    labels: buttons().map(({ dataset }) => dataset["label"]),
    shown: () => buttons().filter((button) => button.hasAttribute("data-active")).map(({ dataset }) => dataset["label"]),
    click: (label) => {
      buttons().find(({ dataset }) => dataset["label"] === label)?.click();
      flush();
    },
  };
}

it("offers the side, the pairs, the rounds and the time limit, and shows what is on", () => {
  const { labels, shown, click } = mount(false);
  expect(labels).toEqual(["card position", "pairs per game", "pages per game", "no time limit", "time limit"]);
  expect(shown()).toEqual(["pairs per game", "pages per game", "no time limit"]);
  click("card position");
  click("time limit");
  expect(shown()).toEqual(["card position", "pairs per game", "pages per game", "time limit"]);
});

it("has no pairs per game for an Assess & Review activity", () => {
  expect(mount(true).labels).toEqual(["card position", "pages per game", "no time limit", "time limit"]);
});
