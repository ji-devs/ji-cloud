import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { byText, click, component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { drawLine, stubBoard } from "../../../components/testing";
import { applySource, selectTab } from "../actions";
import { openAlphabetEditor } from "../alphabets";
import { setEditingStrokes } from "../strokes";
import { alphabet, createTestBase, glyph, item, stubApi } from "../testing";
import { Main } from "./main";

vi.mock(import("../../../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => null }));

beforeEach(() => {
  stubApi(() => undefined);
  stubBrowser();
  stubBoard();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(content: Parameters<typeof createTestBase>[0] = {}, step: Parameters<typeof createTestBase>[1] = "Two") {
  const test = createTestBase(content, step);
  mount(() => <Main base={test.base} />);
  return test;
}
const buttons = (name: string): HTMLButtonElement[] => [...component(name).querySelectorAll("button")];
const chips = (): (string | null)[] => [...component("TracingSelectionStrip").querySelectorAll('[dir] > button[aria-pressed]')].map((chip) => `${chip.textContent}${chip.getAttribute("aria-pressed") === "true" ? "*" : ""}`);
const boardLabel = (): string | null => component("TracingBoard").querySelector("svg")?.getAttribute("aria-label") ?? null;

function drag(type: string, element: Element | undefined): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true });
  element?.dispatchEvent(event);
  flush();
  return event.defaultPrevented;
}

it("shows the board on Content and Settings only, with the strip on Content", () => {
  const { step } = open({ items: [item("A")] }, "One");
  const shown = (): boolean[] => [hasComponent("TracingBoard"), hasComponent("TracingSelectionStrip"), hasComponent("TracingLegend")];
  expect(shown()).toEqual([false, false, false]);
  const seen = (["Two", "Three", "Four"] as const).map((next) => {
    step.set(next);
    flush();
    return shown();
  });
  expect(seen).toEqual([[true, true, false], [true, false, true], [false, false, false]]);
});

it("names One, A range and Pick by the source", () => {
  const { base } = open();
  const texts = (): string[] => [...component("TracingSelectionStrip").querySelectorAll("label > span")].map(({ textContent }) => textContent);
  expect([component("TracingSelectionStrip").querySelector('[role="radiogroup"]')?.getAttribute("aria-label"), texts()]).toEqual(["Letters to trace", ["One letter", "A range", "Pick letters"]]);
  applySource(base, { BuiltIn: { set: "Numbers", case: "Upper" } });
  flush();
  expect(texts()).toEqual(["One number", "A range", "Pick numbers"]);
  applySource(base, { BuiltIn: { set: "Shapes", case: "Upper" } });
  flush();
  expect(texts()).toEqual(["One shape", "A range", "Pick shapes"]);
});

it("From and To choose a range, and a chip the item on the board", () => {
  const { last } = open({ selection: { Range: { from: "A", to: "B" } }, items: [item("A"), item("B")] });
  const [from, to] = [...component("TracingSelectionStrip").querySelectorAll("select")];
  if (from === undefined || to === undefined) throw new Error("no selects");
  expect([from.value, to.value, from.options.length]).toEqual(["A", "B", 26]);
  to.value = "D";
  to.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  expect([chips(), last()?.selection]).toEqual([["A*", "B", "C", "D"], { Range: { from: "A", to: "D" } }]);
  document.querySelectorAll<HTMLElement>("[dir] > button[aria-pressed]")[2]?.click();
  flush();
  expect([chips(), boardLabel()]).toEqual([["A", "B", "C*", "D"], "Tracing board, C"]);
});

it("a chip is dragged to another place, only while Pick is on", () => {
  const { labels, base } = open({ selection: "Pick", items: ["A", "B", "C"].map((label) => item(label)) });
  const [a, , c] = [...component("TracingSelectionStrip").querySelectorAll<HTMLElement>("[dir] > button")];
  expect(a?.getAttribute("draggable")).toBe("true");
  expect(drag("dragover", c)).toBe(false);
  drag("dragstart", a);
  expect(drag("dragover", c)).toBe(true);
  drag("drop", c);
  expect(labels()).toEqual(["B", "C", "A"]);
  drag("dragstart", a);
  drag("dragend", a);
  drag("drop", c);
  expect(labels()).toEqual(["B", "C", "A"]);
  base.selection.set("One");
  flush();
  expect(a?.getAttribute("draggable")).toBe("false");
});

it("a banner asks for a letter, then a button opens and closes the stroke tool", () => {
  const { base } = open();
  expect(component("TracingBanner").textContent).toBe("Pick a letter from the grid to start.");
  base.items.set([item("A")]);
  setEditingStrokes(base, false);
  flush();
  click(byText("Edit stroke order"));
  expect([base.editingStrokes.get(), hasComponent("TracingSelectionStrip")]).toEqual([true, false]);
  click(byText("Done"));
  expect([base.editingStrokes.get(), hasComponent("TracingSelectionStrip")]).toEqual([false, true]);
});

it("the button stays while another letter is chosen", () => {
  const { base } = open({ items: [item("A"), item("B")] });
  const before = byText("Edit stroke order");
  click(byText("B"));
  expect(byText("Edit stroke order")).toBe(before);
  expect(base.current.get()).toBe(1);
});

it("the board takes a stroke only while the strokes are edited", () => {
  const { base } = open({ items: [item("A")] });
  drawLine([[100, 100], [900, 100]]);
  expect(base.items.get()[0]?.strokes).toHaveLength(1);
  setEditingStrokes(base, true);
  flush();
  drawLine([[100, 100], [900, 100]]);
  expect(base.items.get()[0]?.strokes).toHaveLength(2);
});

it("has neither strip nor button on an empty Upload tab and while an alphabet is drawn", () => {
  const { base } = open();
  const shown = (): boolean[] => [hasComponent("TracingSelectionStrip"), hasComponent("TracingBanner"), hasComponent("ButtonRect")];
  openAlphabetEditor(base, alphabet([glyph("Б")]));
  flush();
  expect([shown(), boardLabel()]).toEqual([[false, false, false], "Tracing board, Б"]);
  base.alphabetEditor.set(null);
  selectTab(base, "upload");
  flush();
  expect(shown()).toEqual([false, false, false]);
});

it("lists the uploaded shapes, to choose and order them", () => {
  const { base, labels } = open({ source: "Upload", selection: "Pick", items: [item("Shape 1"), item("Shape 2")] });
  expect([chips(), component("TracingSelectionStrip").querySelector('[role="radiogroup"]')]).toEqual([["Shape 1*", "Shape 2"], null]);
  click(byText("Shape 2"));
  expect([base.current.get(), boardLabel()]).toEqual([1, "Tracing board, Shape 2"]);
  byText("Shape 2").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", shiftKey: true, bubbles: true, cancelable: true }));
  flush();
  expect([labels(), document.activeElement?.textContent]).toEqual([["Shape 2", "Shape 1"], "Shape 2"]);
});

it("keeps the mode checked until the question is answered", () => {
  const { base } = open({ selection: "Pick", items: [item("A"), item("B")] });
  click(byText("One letter"));
  const checked = (): string | undefined => component("TracingSelectionStrip").querySelector<HTMLInputElement>("input:checked")?.value;
  expect([checked(), base.pending.get()]).toEqual(["pick", { mode: "one", itemCount: 1 }]);
});

it("Settings names the band by the strictness, and Try it yourself opens the last step", () => {
  const { base, step } = open({ items: [item("A")] }, "Three");
  expect(component("TracingLegend").textContent).toBe("Inside the linesStill counts (Medium)Off track");
  base.playSettings.update((settings) => ({ ...settings, strictness: "Gentle" }));
  flush();
  expect(component("TracingLegend").textContent).toContain("Still counts (Gentle)");
  const [button] = buttons("ButtonRect");
  if (button === undefined) throw new Error("no button");
  click(button);
  expect(step.get()).toBe("Four");
});

it("shows the strip's place even without a strip", () => {
  open({ source: "Upload" });
  expect(get('[data-component="TracingEditCanvas"]', HTMLElement).children).toHaveLength(4);
});
