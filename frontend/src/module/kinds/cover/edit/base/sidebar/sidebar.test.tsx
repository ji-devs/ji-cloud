import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { index as at } from "../../../../../../lib/crash";
import type { CoverContent, CoverStep } from "../../../../../../contract/index";
import { createSidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { click, hasComponent, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import type { Base } from "../state";
import { createTestBase } from "../testing";
import { CoverSidebar } from "./sidebar";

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

function open(first: CoverStep, content: Partial<CoverContent> = {}) {
  const test = createTestBase(content, first);
  const sidebar = createSidebarState<Base>(test.base);
  mount(() => <CoverSidebar state={sidebar} />);
  flush();
  const goTo = (step: CoverStep): void => {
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

it("goes with Continue over the texts, the images and the audio, and then on to the next step", () => {
  const { sidebar, next, saves } = open("Two");
  expect([tabs().length, sidebar.tabKind.get()]).toEqual([3, "text"]);
  expect([next(), sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual([true, "image", true]);
  expect([next(), sidebar.tabKind.get(), hasComponent("AudioInput")]).toEqual([true, "audio", true]);
  expect(next()).toBe(false);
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
