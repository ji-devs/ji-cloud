import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { index as at } from "../../../../../../lib/crash";
import type { PosterContent, PosterStep } from "../../../../../../contract/index";
import { Sidebar } from "../../../../../groups/design/edit/kind/base/sidebar/sidebar";
import { createSidebarState, type SidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { click, hasComponent, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import type { Base } from "../state";
import { createTestBase } from "../testing";
import { Step1 } from "./step-1/step-1";
import { Step2 } from "./step-2/step-2";
import { Step3 } from "./step-3/step-3";

vi.mock("../../../../../../lib/audio/mixer");
vi.mock("../../../../../../lib/paywall", async (original) => ({ ...(await original<object>()), canUseTheme: () => true }));

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  // The searches never answer.
  vi.stubGlobal("fetch", () => new Promise<Response>(() => undefined));
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(first: PosterStep, content: Partial<PosterContent> = {}) {
  const test = createTestBase(content, first);
  const sidebar = createSidebarState<Base>(test.base);
  mount(() => <Sidebar<SidebarState<Base>> state={sidebar} steps={{ One: Step1, Two: Step2, Three: Step3 }} />);
  flush();
  const goTo = (step: PosterStep): void => {
    test.step.set(step);
    flush();
  };
  const next = (): boolean => {
    const handled = test.base.continueNext();
    flush();
    return handled;
  };
  return { ...test, sidebar, goTo, next };
}
const tabs = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')];

it("chooses the theme first, and has nothing beside the preview", () => {
  const { goTo } = open("One");
  expect(document.querySelectorAll('[data-testid="theme.option"]').length).toBeGreaterThan(0);
  goTo("Four");
  expect([tabs().length, document.querySelectorAll('[data-testid="theme.option"]').length]).toEqual([0, 0]);
});

it("goes with Continue from the texts to the images, and past the audio to the next step", () => {
  const { sidebar, next, saves } = open("Two");
  expect([tabs().length, sidebar.tabKind.get()]).toEqual([3, "text"]);
  expect([next(), sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual([true, "image", true]);
  expect([next(), sidebar.tabKind.get(), hasComponent("AudioInput")]).toEqual([false, "image", false]);
  click(at(tabs(), 2));
  expect([sidebar.tabKind.get(), hasComponent("AudioInput"), next()]).toEqual(["audio", true, false]);
  expect(saves).toHaveLength(0);
});

it("goes with Continue from the play settings to the instructions, and starts on the first tab again after another step", () => {
  const { sidebar, goTo, next } = open("Three");
  expect([tabs().length, sidebar.tabKind.get()]).toEqual([2, "play-settings"]);
  expect([next(), sidebar.tabKind.get()]).toEqual([true, "instructions"]);
  expect(next()).toBe(false);
  goTo("One");
  expect(sidebar.tabKind.get()).toBeUndefined();
  goTo("Three");
  expect(sidebar.tabKind.get()).toBe("play-settings");
});

it("searches anew when the open tab of the images is clicked", () => {
  open("Two");
  click(at(tabs(), 1));
  const search = document.querySelector('[data-component="ImageSearch"]');
  expect(search).not.toBeNull();
  click(at(tabs(), 1));
  const again = document.querySelector('[data-component="ImageSearch"]');
  expect(again).not.toBeNull();
  expect(again).not.toBe(search);
});
