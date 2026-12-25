import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Image, ResourceCoverStep } from "../../../../../../contract/index";
import { index as at } from "../../../../../../lib/crash";
import { createSidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { settle } from "../../../../../shell/edit/testing";
import { click, hasComponent, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import type { Base } from "../state";
import { createTestBase } from "../testing";
import { Sidebar } from "./sidebar";
import { createTab } from "./step-2/state";

vi.mock("../../../../../../lib/audio/mixer");
vi.mock("../../../../../../lib/paywall", async (original) => ({ ...(await original<object>()), canUseTheme: () => true }));

const IMAGE: Image = { id: "44444444-4444-4444-4444-444444444444", lib: "Global", kind: "png" };

let signals: AbortSignal[] = [];
beforeEach(() => {
  signals = [];
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  // The searches never answer.
  vi.stubGlobal("fetch", (_input: unknown, init: RequestInit = {}) => {
    if (init.signal) signals.push(init.signal);
    return new Promise<Response>(() => undefined);
  });
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(first: ResourceCoverStep) {
  const test = createTestBase({}, first);
  const sidebar = createSidebarState<Base>(test.base);
  mount(() => <Sidebar state={sidebar} />);
  flush();
  const goTo = (step: ResourceCoverStep): void => {
    test.step.set(step);
    flush();
  };
  return { ...test, sidebar, goTo };
}
const tabs = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')];
const themes = (): number => document.querySelectorAll('[data-testid="theme.option"]').length;

it("chooses the theme first, and has nothing beside the preview", () => {
  const { goTo } = open("One");
  expect(themes()).toBeGreaterThan(0);
  goTo("Three");
  expect([tabs().length, themes(), hasComponent("ImageSearch")]).toEqual([0, 0, false]);
});

it("opens the content on the images, each time, beside a tab for the texts", () => {
  const { sidebar, goTo, base } = open("Two");
  expect([tabs().length, sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual([2, "image", true]);
  click(at(tabs(), 0));
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual(["text", false]);
  expect(base.continueNext()).toBe(false);
  expect(sidebar.tabKind.get()).toBe("text");
  goTo("One");
  goTo("Two");
  expect(sidebar.tabKind.get()).toBe("image");
});

it("adds the chosen image to the stage", () => {
  const { base, last } = createTestBase();
  const tab = createTab(base, "image");
  if (tab.kind !== "image") throw new Error("no search");
  tab.images.callbacks.onSelect?.(IMAGE);
  expect(last()?.base.stickers).toMatchObject([{ Text: {} }, { Sprite: { image: IMAGE } }]);
  expect(() => createTab(base, "audio")).toThrow("not implemented: unsupported tab kind!");
});

it("ends the image search with its view: on another tab, on the same tab again, and on another step", async () => {
  const { goTo } = open("Two");
  await settle();
  click(at(tabs(), 1));
  await settle();
  expect(signals.map(({ aborted }) => aborted)).toEqual([true, false]);
  goTo("One");
  expect(signals.map(({ aborted }) => aborted)).toEqual([true, true]);
});
