import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DragDropContent, DragDropStep } from "../../../../../../contract/index";
import { index as at } from "../../../../../../lib/crash";
import { SidebarBoard } from "../../../../../groups/design/edit/kind/base/sidebar/sidebar-board";
import { click, get, hasComponent, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import { AUDIO, item } from "../../../play/base/testing";
import { setDragItemDeselected, setDragItemSelected } from "../actions";
import { createTestBase } from "../testing";
import { createSidebar, type Sidebar } from "./state";
import { Step1 } from "./step-1/step-1";
import { Step2 } from "./step-2/step-2";
import { Step3 } from "./step-3/step-3";
import { Step4 } from "./step-4/step-4";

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

function open(first: DragDropStep, content: Partial<DragDropContent> = {}) {
  const test = createTestBase({ items: [item("a", "Static"), item("b", "Interactive")], ...content }, first);
  const sidebar = createSidebar(test.base);
  mount(() => <SidebarBoard<Sidebar> state={sidebar} steps={{ One: Step1, Two: Step2, Three: Step3, Four: Step4 }} />);
  flush();
  const goTo = (step: DragDropStep): void => {
    test.step.set(step);
    flush();
  };
  const next = (): boolean => {
    const handled = test.base.continueNext();
    flush();
    return handled;
  };
  const stage = () => [sidebar.stickerPhase.get()?.kind, sidebar.tracePhase.get()];
  return { ...test, sidebar, goTo, next, stage };
}
const tabs = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')];
const text = (): string => document.body.textContent;

it("edits the scene in the first two steps, and opens the second one on the texts", () => {
  const { sidebar, goTo, next, stage } = open("One");
  expect([document.querySelectorAll('[data-testid="theme.option"]').length > 0, ...stage()]).toEqual([true, "Scene", undefined]);
  goTo("Two");
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch"), ...stage()]).toEqual(["text", false, "Scene", undefined]);
  expect(next()).toBe(true);
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual(["image", true]);
  expect(next()).toBe(false);
});

it("goes with Continue from choosing the items over their audio and the areas to the places", () => {
  const { sidebar, next, stage } = open("Three");
  expect(tabs()).toHaveLength(4);
  expect([sidebar.tabKind.get(), ...stage()]).toEqual(["select", "Select", undefined]);
  expect(text()).toContain("Select ALL items that students can drag");
  const chosen = sidebar.stickerPhase.get();
  expect(next()).toBe(true);
  expect(sidebar.tabKind.get()).toBe("audio");
  expect(sidebar.stickerPhase.get()).toBe(chosen);
  expect(text()).toContain("Select an item to add audio");
  expect(next()).toBe(true);
  expect([sidebar.tabKind.get(), ...stage()]).toEqual(["trace", "Static", "Edit"]);
  expect(text()).toContain("Trace areas where items can be dropped");
  expect(next()).toBe(true);
  expect([sidebar.tabKind.get(), ...stage()]).toEqual(["place", "Drag", "Show"]);
  expect(get('[data-testid="dragDrop.dragPrompt"]', HTMLElement).textContent).toBe("Place each item in their correct areas");
  expect(next()).toBe(false);
});

it("keeps the stage of the open tab when that tab is clicked", () => {
  const { sidebar } = open("Three");
  click(at(tabs(), 3));
  const state = sidebar.stickerPhase.get();
  expect(state?.kind).toBe("Drag");
  click(at(tabs(), 3));
  expect(sidebar.stickerPhase.get()).toBe(state);
});

it("has the audio of the selected item, and a new input for each time it is selected", () => {
  const { base } = open("Three", { items: [item("a", "Static"), item("b", { Interactive: { audio: AUDIO, target_transform: null } })] });
  click(at(tabs(), 1));
  const input = (): Element | null => document.querySelector('[data-component="AudioInput"]');
  expect(input()).toBeNull();
  setDragItemSelected(base, 1);
  flush();
  const first = input();
  expect(first).not.toBeNull();
  setDragItemSelected(base, 1);
  flush();
  expect(input()).not.toBeNull();
  expect(input()).not.toBe(first);
  setDragItemDeselected(base, 1);
  flush();
  expect(input()).toBeNull();
});

it("goes from the settings over the instructions to the feedback, beside the finished scene", () => {
  const { sidebar, next, stage } = open("Four");
  expect([sidebar.tabKind.get(), hasComponent("InstructionsEditor"), ...stage()]).toEqual(["play-settings", false, "Static", undefined]);
  expect([next(), sidebar.tabKind.get(), hasComponent("InstructionsEditor")]).toEqual([true, "instructions", true]);
  expect([next(), sidebar.tabKind.get(), next()]).toEqual([true, "feedback", false]);
});

it.each([
  [1, "instructions"],
  [2, "feedback"],
] as const)("saves while the text of tab %i is typed, and makes one undo step of it at the end", (tab, key) => {
  const { saves, base } = open("Four");
  click(at(tabs(), tab));
  const area = get("textarea", HTMLTextAreaElement);
  area.value = "Go";
  area.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect(saves.at(-1)?.[key].text).toBe("Go");
  expect(base.history.undoable()).toBe(false);
  area.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect(base.history.getCurrent().content?.[key].text).toBe("Go");
  expect(base.history.undoable()).toBe(true);
});

it("has no sidebar in the preview, and leaves the stage as the last step had it", () => {
  const { sidebar, goTo, stage } = open("Three");
  click(at(tabs(), 2));
  goTo("Five");
  expect([sidebar.tabKind.get(), tabs().length, ...stage()]).toEqual([undefined, 0, "Static", "Edit"]);
});
