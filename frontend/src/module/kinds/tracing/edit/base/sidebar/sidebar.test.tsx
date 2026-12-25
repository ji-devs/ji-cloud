import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { byText, click, component, hasComponent, mount, stubBrowser, unmountAll } from "../../../../../../ui/overlay/testing";
import { createSidebarState } from "../../../../../groups/design/edit/kind/base/sidebar/state";
import { settle } from "../../../../../shell/edit/testing";
import { openAlphabetEditor } from "../alphabets";
import { setEditingStrokes } from "../strokes";
import { texts } from "../../../components/testing";
import { alphabet, ALPHABET_ID, createTestBase, glyph, item, LINE, stubApi, summary } from "../testing";
import { TracingSidebar } from "./sidebar";

vi.mock(import("../../../../../../lib/auth"), async (original) => ({ ...(await original()), getUser: () => ({ scopes: ["Admin"] }) as never }));
vi.mock("../../../../../../lib/audio/mixer");

beforeEach(() => {
  stubApi(({ path }) => (path === "" ? [200, { alphabets: [summary("Russian", { can_edit: true })] }] : undefined));
  stubBrowser();
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(content: Parameters<typeof createTestBase>[0] = {}, step: Parameters<typeof createTestBase>[1] = "Two") {
  const test = createTestBase(content, step);
  const state = createSidebarState(test.base);
  mount(() => <TracingSidebar state={state} />);
  return { ...test, state };
}
const grid = (): string[] => [...component("TracingLetterGrid").querySelectorAll("button")].map((button) => `${button.getAttribute("aria-label") ?? ""}${button.disabled ? "-" : ""}${button.getAttribute("aria-pressed") === "true" ? "*" : ""}`);
const options = (): string[] => [...component("TracingSelect").querySelectorAll("option")].map(({ textContent }) => textContent);
const all = <T extends Element>(name: string, selector: string): T[] => [...component(name).querySelectorAll<T>(selector)];
const tabs = (): (string | null)[] => [...document.querySelectorAll('[role="tab"][aria-selected="true"]')].map(({ textContent }) => textContent);

function choose(value: string): HTMLSelectElement {
  const [select] = all<HTMLSelectElement>("TracingSelect", "select");
  if (select === undefined) throw new Error("no select");
  select.value = value;
  select.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
  return select;
}
function input(element: HTMLInputElement | undefined, value: string): void {
  if (element === undefined) throw new Error("no input");
  element.value = value;
  element.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
}

/** Drags a slider and lets it go. */
function slide(element: HTMLInputElement | undefined, value: string): void {
  input(element, value);
  element?.dispatchEvent(new Event("change", { bubbles: true }));
  flush();
}

it("the grid shows the current item, the others, and picks on a click", () => {
  const { labels } = open({ selection: "Pick", items: [item("A"), item("C")] });
  expect(grid().slice(0, 4)).toEqual(["A*", "B", "C*", "D"]);
  click(byText("B"));
  expect([labels(), grid().slice(0, 4)]).toEqual([["A", "C", "B"], ["A*", "B*", "C*", "D"]]);
  expect(component("TracingSidebarSection").textContent).toContain("Letter sound (B)");
});

it("a tab changes the source, and asks first when there are items", () => {
  const { base } = open();
  click(byText("Shapes"));
  expect([tabs(), hasComponent("TracingSelect"), all("TracingLetterGrid", "svg").length]).toEqual([["Shapes"], false, 8]);
  base.items.set([item("Heart")]);
  flush();
  expect(byText("Shape sound")).toBeDefined();
  click(byText("Numbers"));
  expect([tabs(), base.pending.get()?.itemCount]).toEqual([["Shapes"], 1]);
});

it("the select offers the alphabets and the actions, and shows its value again after an action", async () => {
  const { base } = open();
  await settle();
  flush();
  expect(options()).toEqual(["English", "Hebrew (print)", "Hebrew (cursive)", "Russian", "+ Add another language…", "Manage languages"]);
  const select = choose("add");
  expect([select.value, base.dialog.get()?.kind]).toEqual(["english", "add"]);
  choose("manage");
  expect(base.dialog.get()?.kind).toBe("manage");
  choose("hebrew_print");
  expect([base.source.get(), component("TracingLetterGrid").querySelector("[dir]")?.getAttribute("dir"), hasComponent("TracingSegmented")]).toEqual([{ BuiltIn: { set: "HebrewPrint", case: "Upper" } }, "rtl", true]);
  // Hebrew has no case: only the tabs are left.
  expect(document.querySelectorAll('[data-component="TracingSegmented"]')).toHaveLength(1);
});

it("the case is a radio group, and changes the letters", () => {
  const { base } = open();
  const group = document.querySelector('[role="radiogroup"][aria-label="Letter case"]');
  expect([...(group?.children ?? [])].map((radio) => [radio.textContent, radio.getAttribute("role"), radio.getAttribute("aria-checked")])).toEqual([["ABC", "radio", "true"], ["abc", "radio", "false"]]);
  click(byText("abc"));
  expect([base.source.get(), grid()[0]]).toEqual([{ BuiltIn: { set: "English", case: "Lower" } }, "a"]);
});

it("an alphabet that the author can edit has Draw strokes, and letters without strokes cannot be picked", async () => {
  const { base } = open({ source: { SharedAlphabet: { id: ALPHABET_ID, case: "Upper" } } });
  await settle();
  base.alphabet.set(alphabet([glyph("Б"), glyph("в", { strokes: [] })]));
  base.alphabetFailed.set(false);
  flush();
  expect(grid()).toEqual(["Б", "в-"]);
  expect(all<HTMLElement>("TracingLetterGrid", "button").map(({ title }) => title)).toEqual(["Б", "Strokes not drawn yet"]);
  expect(byText("Draw strokes")).toBeDefined();
});

it("says when the letters cannot be read, and tries again", async () => {
  const { base } = open({ source: { SharedAlphabet: { id: "00000000-0000-4000-8000-0000000000c9", case: "Upper" } } });
  await settle();
  flush();
  expect([hasComponent("TracingLetterGrid"), all<HTMLSelectElement>("TracingSelect", "select")[0]?.selectedOptions[0]?.textContent]).toEqual([false, "Shared alphabet"]);
  stubApi(() => [200, { alphabet: alphabet([glyph("Б")], { id: "00000000-0000-4000-8000-0000000000c9" }), can_edit: false }]);
  click(byText("Try again"));
  await settle();
  flush();
  expect([base.alphabetFailed.get(), grid()]).toEqual([false, ["Б"]]);
});

it("the stroke tool lists, selects, orders and deletes the strokes, and Done closes it", () => {
  const other = { path: "M100 100 L900 100" };
  const { base, last } = open({ items: [item("A", { strokes: [LINE, other] })] });
  setEditingStrokes(base, true);
  flush();
  expect(texts(byText("Stroke 2"))).toEqual(["Stroke", " ", "2"]);
  click(byText("Stroke 2"));
  expect(base.board.get().highlight).toBe(1);
  const [first, second] = all<HTMLElement>("TracingStrokeTool", "li");
  for (const [type, row] of [["dragstart", first], ["dragover", second], ["drop", second]] as const) row?.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
  flush();
  expect(last()?.items[0]?.strokes).toEqual([other, LINE]);
  const [remove] = all<HTMLElement>("TracingStrokeTool", '[aria-label="Delete Stroke 1"]');
  if (remove === undefined) throw new Error("no delete");
  click(remove);
  expect(last()?.items[0]?.strokes).toEqual([LINE]);
  slide(all<HTMLInputElement>("TracingStrokeTool", "input")[0], "200");
  expect(last()?.items[0]?.lane_width).toBe(200);
  click(byText("Edit points"));
  expect([byText("Edit points").getAttribute("aria-pressed"), byText("Draw stroke").getAttribute("aria-pressed")]).toEqual(["true", "false"]);
  click(byText("Clear all"));
  expect(byText("Drag on the canvas to draw the first stroke.")).toBeDefined();
  click(byText("Done"));
  expect([base.editingStrokes.get(), hasComponent("TracingLetterGrid")]).toEqual([false, true]);
});

it("Upload has a stroke tool once there is a shape, which stays while the shape changes", () => {
  const { labels } = open({ source: "Upload" });
  expect([hasComponent("TracingStrokeTool"), hasComponent("ImageSearch")]).toEqual([false, true]);
  click(byText("+ Add another shape"));
  expect(labels()).toEqual(["Shape 1"]);
  const [slider] = all<HTMLInputElement>("TracingStrokeTool", "input");
  input(slider, "100");
  const [next] = all<HTMLInputElement>("TracingStrokeTool", "input");
  expect([next === slider, next?.value]).toEqual([true, "100"]);
  click(byText("Remove this shape"));
  expect([labels(), hasComponent("TracingStrokeTool")]).toEqual([[], false]);
});

it("the panel of an alphabet goes from letter to letter and shows an error", () => {
  const { base } = open();
  openAlphabetEditor(base, alphabet([glyph("Б"), glyph("в", { strokes: [] })]));
  flush();
  const title = (): string | null => document.querySelector("h2")?.textContent ?? null;
  expect([title(), document.querySelector('[role="status"]')?.textContent]).toEqual(["Russian — в (2 of 2)", "1 of 2 letters ready"]);
  click(byText("Previous"));
  expect(title()).toBe("Russian — Б (1 of 2)");
  base.alphabetEditor.get()?.error.set("The strokes could not be saved.");
  flush();
  expect(document.querySelector('[role="alert"]')?.textContent).toBe("The strokes could not be saved.");
  click(byText("Done"));
  expect([base.alphabetEditor.get(), hasComponent("TracingStrokeTool")]).toEqual([null, false]);
});

it("the settings are saved one by one, and another limit of tries has a radio too", () => {
  const settings = createTestBase().base.playSettings.get();
  const { last, base, state } = open({ items: [item("A")], play_settings: { ...settings, attempts: { Limited: 2 } } }, "Three");
  flush();
  const radio = (text: string): HTMLInputElement => {
    const control = byText(text).closest("label")?.querySelector("input") ?? null;
    if (control === null) throw new Error(`no control ${text}`);
    return control;
  };
  expect([state.tabKind.get(), radio("Unlimited").checked, radio("1").checked, radio("2").checked, radio("3").checked, radio("Medium").checked]).toEqual(["play-settings", false, false, true, false, true]);
  radio("Strict").click();
  radio("3").click();
  all<HTMLInputElement>("TracingSettings", 'input[type="radio"]').at(-1)?.click();
  radio("Show score to student").click();
  slide(all<HTMLInputElement>("TracingSettings", 'input[type="range"]')[0], "85");
  expect(last()?.play_settings).toEqual({ ...settings, strictness: "Strict", attempts: { Limited: 3 }, out_of_order: "ContinueLosePoints", show_score: false, passing_score: 85 });
  expect(component("TracingSettings").textContent).toContain("85%");
  expect(base.continueNext()).toBe(true);
  flush();
  expect([state.tabKind.get(), hasComponent("TracingSettings"), base.continueNext()]).toEqual(["instructions", false, true]);
  flush();
  expect([state.tabKind.get(), base.continueNext()]).toEqual(["feedback", false]);
});
