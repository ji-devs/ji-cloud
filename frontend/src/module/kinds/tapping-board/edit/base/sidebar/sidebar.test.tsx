import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TappingBoardContent, TappingBoardStep } from "../../../../../../contract/index";
import { createSidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { click, get, hasComponent, mount, unmountAll } from "../../../../../../ui/overlay/testing";
import { selectTrace } from "../../../../../systems/traces/edit/actions";
import { getTrace } from "../../../../../systems/traces/edit/state";
import { AUDIO, ellipse } from "../../../play/base/testing";
import { createTestBase } from "../testing";
import { TappingBoardSidebar } from "./sidebar";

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

const TRACES = [ellipse({ audio: AUDIO, text: "Cat" }), ellipse({ audio: AUDIO })];

function open(first: TappingBoardStep, content: Partial<TappingBoardContent> = {}) {
  const test = createTestBase({ traces: TRACES, ...content }, first);
  const sidebar = createSidebarState(test.base);
  mount(() => <TappingBoardSidebar state={sidebar} />);
  flush();
  const goTo = (step: TappingBoardStep): void => {
    test.step.set(step);
    flush();
  };
  const next = (): boolean => {
    const handled = test.base.continueNext();
    flush();
    return handled;
  };
  const choose = (index: number | null): void => {
    if (index === null) test.base.traces.selectedIndex.set(null);
    else selectTrace(test.base.traces, index);
    flush();
  };
  return { ...test, sidebar, goTo, next, choose };
}
const titles = (): (string | null)[] => [...document.querySelectorAll('[data-testid="moduleEditor.tabTitle"]')].map((title) => title.getAttribute("title"));
const field = (): HTMLTextAreaElement => get("textarea", HTMLTextAreaElement);
const isPreviewOff = (): boolean => "disabled" in get('[data-testid="tappingBoard.labelPreview"]', HTMLElement).dataset;
const hasDelete = (): boolean => document.querySelector('[data-testid="tappingBoard.labelDelete"]') !== null;
function type(value: string, event: "input" | "change"): void {
  field().value = value;
  field().dispatchEvent(new Event(event, { bubbles: true }));
  flush();
}

it("goes with Continue from the texts to the pictures, and on", () => {
  const { sidebar, next } = open("Two");
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual(["text", false]);
  expect(next()).toBe(true);
  expect([sidebar.tabKind.get(), hasComponent("ImageSearch")]).toEqual(["image", true]);
  expect(next()).toBe(false);
});

it("asks for an area while none is selected, and goes on with Continue", () => {
  const { next } = open("Three");
  expect(document.body.textContent).toContain("Trace and select to add audio or label");
  expect([titles(), next()]).toEqual([[], false]);
});

it("has the audio of a selected area first, then its label, then goes on", () => {
  const { next, choose } = open("Three");
  choose(0);
  expect([titles(), hasComponent("AudioInput")]).toEqual([["Audio", "Label"], true]);
  expect(next()).toBe(true);
  expect([hasComponent("AudioInput"), field().value]).toEqual([false, "Cat"]);
  expect(next()).toBe(false);
});

it("tells the header which tab is open, for its tip", () => {
  const { sidebar, next, choose } = open("Three");
  choose(0);
  expect(sidebar.tabKind.get()).toBe("audio");
  next();
  expect(sidebar.tabKind.get()).toBe("label");
});

it("deletes the audio of the selected area only, and saves it", () => {
  const { choose, saves } = open("Three");
  choose(1);
  click(get('[data-component="AudioInput"] [data-slot="delete"] button', HTMLButtonElement));
  flush();
  expect(saves.map(({ traces }) => traces.map(({ audio }) => audio))).toEqual([[AUDIO, null]]);
});

it("keeps the open tab from one area to another, also after none was selected", () => {
  const { next, choose } = open("Three");
  choose(0);
  next();
  choose(1);
  expect(field().value).toBe("");
  choose(null);
  choose(0);
  expect(field().value).toBe("Cat");
});

it("saves a label when its field is left, an empty one as none", () => {
  const { next, choose, saves } = open("Three");
  choose(1);
  next();
  expect([isPreviewOff(), hasDelete()]).toEqual([false, false]);
  type("Dog", "input");
  expect([saves.length, isPreviewOff(), hasDelete()]).toEqual([0, false, true]);
  type("Dog", "change");
  type("", "change");
  expect(saves.map(({ traces }) => traces[1]?.text)).toEqual(["Dog", null]);
});

it("deletes the saved label with Delete, and keeps the audio", () => {
  const { next, choose, saves } = open("Three");
  choose(0);
  next();
  click(get('[data-testid="tappingBoard.labelDelete"]', HTMLElement));
  flush();
  expect([field().value, isPreviewOff(), hasDelete(), saves.length]).toEqual(["", false, false, 1]);
  expect(saves[0]?.traces[0]).toMatchObject({ text: null, audio: AUDIO });
  choose(1);
  choose(0);
  expect(field().value).toBe("");
});

it("disables the button of the preview for an area without audio and label", () => {
  const { next, choose } = open("Three");
  choose(1);
  click(get('[data-component="AudioInput"] [data-slot="delete"] button', HTMLButtonElement));
  flush();
  next();
  const button = get('[data-testid="tappingBoard.labelPreview"] button', HTMLButtonElement);
  expect(button.disabled).toBe(true);
  type("Dog", "input");
  expect(button.disabled).toBe(false);
});

it("previews the label and the audio that are saved", () => {
  const { base, next, choose } = open("Three");
  const bounds = { x: 0.1, y: 0.1, width: 0.2, height: 0.2, invertY: false };
  getTrace(base.traces, 0)?.selectBox.bounds.set(bounds);
  choose(0);
  next();
  type("Typed", "input");
  click(get('[data-testid="tappingBoard.labelPreview"]', HTMLElement));
  expect(base.tracesMeta.get().map(({ bubble }) => bubble.get())).toMatchObject([{ bounds, audio: AUDIO, text: "Cat" }, null]);
});

it("goes from the settings to the instructions and on, without a feedback", () => {
  const { sidebar, next } = open("Four");
  expect([titles(), sidebar.tabKind.get()]).toEqual([["Play Settings", "Instructions"], "play-settings"]);
  expect([next(), sidebar.tabKind.get(), hasComponent("InstructionsEditor")]).toEqual([true, "instructions", true]);
  expect(next()).toBe(false);
});

it("saves the instructions while they are typed, and makes one undo step of them at the end", () => {
  const { next, saves, base } = open("Four");
  next();
  type("Go", "input");
  expect(saves.at(-1)?.base.instructions.text).toBe("Go");
  expect(base.history.undoable()).toBe(false);
  type("Go", "change");
  expect(base.history.getCurrent().content?.base.instructions.text).toBe("Go");
  expect(base.history.undoable()).toBe(true);
});

it("has no sidebar in the preview, and opens a step again on its first tab", () => {
  const { sidebar, next, goTo } = open("Four");
  next();
  goTo("Five");
  expect([sidebar.tabKind.get(), titles()]).toEqual([undefined, []]);
  goTo("Four");
  expect(sidebar.tabKind.get()).toBe("play-settings");
});
