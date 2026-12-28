import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createMutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";
import { Sidebar, type DesignStep } from "./sidebar";
import { SidebarBoard, type BoardStep } from "./sidebar-board";
import { createTestBase } from "../../../testing";
import { createSidebarState } from "./state";
import { createStep1 } from "./step-1/state";
import { Step1 } from "./step-1/step-1";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it("shows the board step's sidebar and none for the preview, whose tab is undefined too", () => {
  const step = createMutable<BoardStep>("Two");
  const state = createSidebarState({ step });
  const seen: (MenuTabKind | undefined)[] = [];
  const named = (name: string, tab?: MenuTabKind) => () => {
    seen.push(state.tabKind.get());
    if (tab !== undefined) state.tabKind.set(tab);
    return <p>{name}</p>;
  };
  dispose = render(() => <SidebarBoard state={state} steps={{ One: named("1"), Two: named("2", "text"), Three: named("3", "audio"), Four: named("4") }} />, document.body);
  flush();
  expect(document.body.textContent).toBe("2");
  expect(state.tabKind.get()).toBe("text");
  step.set("Three");
  flush();
  expect(document.body.textContent).toBe("3");
  expect(state.tabKind.get()).toBe("audio");
  // Reset before each step is made, not after.
  expect(seen).toEqual([undefined, undefined]);
  step.set("Five");
  flush();
  expect(document.body.textContent).toBe("");
  expect(state.tabKind.get()).toBeUndefined();
  step.set("One");
  flush();
  expect(document.body.textContent).toBe("1");
  step.set("Four");
  flush();
  expect(document.body.textContent).toBe("4");
});

it("shows three steps in the kinds without a fourth, and nothing for the preview", () => {
  const step = createMutable<DesignStep>("One");
  const state = createSidebarState({ step });
  dispose = render(() => <Sidebar state={state} steps={{ One: () => <p>1</p>, Two: () => <p>2</p>, Three: () => <p>3</p> }} />, document.body);
  const shown = (["One", "Two", "Three", "Four"] as const).map((next) => {
    step.set(next);
    flush();
    return document.body.textContent;
  });
  expect(shown).toEqual(["1", "2", "3", ""]);
});

it("shows the themes and the background dialog's button in the first step", () => {
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  const state = createStep1(createSidebarState(createTestBase().base));
  dispose = render(() => <Step1 state={state} />, document.body);
  flush();
  expect(document.querySelector('[data-component="ThemeSelectorOption"]')).not.toBeNull();
  expect(document.querySelector('[data-testid="design.fromScratch"]')).not.toBeNull();
});
