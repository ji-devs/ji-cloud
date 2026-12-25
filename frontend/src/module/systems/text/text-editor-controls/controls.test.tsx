// The text toolbar: what it shows of the controls and which change each part of it sends (./controls.tsx).
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DEFAULT_TEXT_VALUE, textValueFromStr } from "../../../../lib/module-body/design";
import { textEditorFontMenu } from "../../../../lib/themes";
import { click, get, mount, mouseDown, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { clearWysiwygRef, createTextEditor, setWysiwygRef, type TextEditorCallbacks } from "../state";
import { fontToCss, INITIAL_CONTROLS, type ControlsChange, type ControlsState } from "../types";
import { TextEditorControlsPanel } from "./controls";

beforeEach(stubBrowser);
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function open(callbacks: TextEditorCallbacks = {}) {
  const editor = createTextEditor(() => "Blank", null, callbacks);
  const changes: ControlsChange[] = [];
  const wysiwyg = { setValueAsString: () => {}, clearValue: () => {}, selectAll: () => {}, setControlValue: (change: ControlsChange) => changes.push(change) };
  mount(() => <TextEditorControlsPanel editor={editor} />);
  const edit = (controls: Partial<ControlsState> = {}): void => {
    setWysiwygRef(editor, wysiwyg);
    editor.controls.set({ ...INITIAL_CONTROLS, ...controls });
    flush();
  };
  return { editor, changes, edit };
}
const button = (kind: string): HTMLElement => get(`[data-testid="text.controlButton"][data-kind="${kind}"]`, HTMLElement);
const press = (kind: string): void => click(get("button", HTMLElement, button(kind)));
const active = (): (string | undefined)[] => [...document.querySelectorAll<HTMLElement>('[data-testid="text.controlButton"][data-active]')].map((element) => element.dataset["kind"]);
const options = (select: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-testid="${select}"] [data-testid="text.option"]`)];
const insert = (): HTMLButtonElement => get('[data-testid="moduleEditor.insertText"]', HTMLButtonElement);

test("without an editor only the insert button works; with one only the rest", () => {
  const onNewText = vi.fn();
  const { editor, edit } = open({ onNewText });
  const root = get('[data-testid="textControls.root"]', HTMLElement);
  expect(root.dataset["controlsDisabled"]).toBe("");
  expect(insert().disabled).toBe(false);
  click(insert());
  expect(onNewText).toHaveBeenCalledExactlyOnceWith(textValueFromStr(DEFAULT_TEXT_VALUE));
  edit();
  expect(root.dataset["controlsDisabled"]).toBeUndefined();
  expect(insert().disabled).toBe(true);
  clearWysiwygRef(editor);
  flush();
  expect(root.dataset["controlsDisabled"]).toBe("");
});

test("each button sends its change and shows the reported state", () => {
  const { changes, edit } = open();
  edit();
  expect(active()).toEqual(["h1", "align-left"]);
  for (const kind of ["h1", "h2", "p1", "p2", "bold", "italic", "underline", "align-left", "align-center", "align-right"]) press(kind);
  expect(changes).toEqual([
    { key: "element", value: "H1" }, { key: "element", value: "H2" }, { key: "element", value: "P1" }, { key: "element", value: "P2" },
    { key: "weight", value: 700 }, { key: "italic", value: true }, { key: "underline", value: true },
    { key: "align", value: "Left" }, { key: "align", value: "Center" }, { key: "align", value: "Right" },
  ]);
  edit({ element: "P2", weight: 700, italic: true, underline: true, align: "Right" });
  expect(active()).toEqual(["p2", "bold", "italic", "underline", "align-right"]);
});

test("the font menu has the theme's fonts, each drawn in itself", () => {
  const { changes, edit } = open();
  edit();
  const fonts = textEditorFontMenu("Blank");
  expect(options("text.font").map((option) => option.textContent.trim())).toEqual(fonts);
  expect(get('[data-testid="text.font"]', HTMLElement).dataset["value"]).toBe("Roboto Slab - Regular");
  const at = fonts.findIndex((font) => font !== "Roboto Slab - Regular");
  click(get('[data-component="BaseOption"]', HTMLElement, options("text.font")[at]));
  expect(changes).toEqual([{ key: "font", value: fontToCss(fonts[at] ?? "") }]);
});

test("the weight menu, and a saved weight it does not have", () => {
  const { changes, edit } = open();
  edit({ weight: 900 });
  const shown = (): string | undefined => get('[data-testid="text.weight"]', HTMLElement).dataset["value"];
  expect(options("text.weight").map((option) => option.textContent.trim())).toEqual(["Light", "Regular", "Bold", "Bolder"]);
  expect(shown()).toBe("Bolder");
  click(get('[data-component="BaseOption"]', HTMLElement, options("text.weight")[0]));
  expect(changes).toEqual([{ key: "weight", value: 200 }]);
  edit({ weight: 300 });
  expect(shown()).toBe("Custom");
});

test("the size counts by one between 1 and 300", () => {
  const { changes, edit } = open();
  const step = (sign: string): void => click([...document.querySelectorAll<HTMLElement>('[data-testid="text.fontSize"] button')].find((element) => element.textContent === sign) ?? document.body);
  const label = (): string | null => get('[data-testid="text.fontSize"] label', HTMLElement).textContent;
  const last = () => changes.at(-1);
  const select = get('[data-testid="text.fontSize"] select', HTMLSelectElement);
  expect([label(), select.selectedIndex], "no text is edited").toEqual(["", -1]);
  edit({ fontSize: 255 });
  step("+");
  expect(last()).toEqual({ key: "fontSize", value: 256 });
  expect(label()).toBe("256");
  edit({ fontSize: 300 });
  step("+");
  edit({ fontSize: 1 });
  step("-");
  expect(changes).toHaveLength(1);
  expect(select.options).toHaveLength(16);
  expect(select.selectedIndex, "1 is not in the list").toBe(-1);
  edit({ fontSize: 40 });
  expect(select.value).toBe("40");
  select.value = "120";
  select.dispatchEvent(new Event("input", { bubbles: true }));
  flush();
  expect(last()).toEqual({ key: "fontSize", value: 120 });
});

test("without a text being edited the toolbar shows no values", () => {
  const { editor, edit } = open();
  const shown = (): (string | undefined)[] => ["font", "weight"].map((name) => get(`[data-testid="text.${name}"]`, HTMLElement).dataset["value"]);
  expect([...shown(), ...active()]).toEqual(["", ""]);
  edit();
  expect(shown()).toEqual(["Roboto Slab - Regular", "Regular"]);
  clearWysiwygRef(editor);
  flush();
  expect([...shown(), ...active()]).toEqual(["", ""]);
});

test("the three colours share one picker, which a mousedown outside closes", () => {
  const { editor, changes, edit } = open();
  edit({ color: "#FF0000FF" });
  const colors = get('[data-testid="text.colors"]', HTMLElement);
  for (const [kind, key] of [["color", "color"], ["highlight-color", "highlightColor"], ["box-color", "boxColor"]] as const) {
    press(kind);
    expect(colors.hasAttribute("data-open")).toBe(true);
    expect(active()).toContain(kind);
    const item = get('[data-testid="colorSelect.item"]', HTMLElement);
    click(item);
    expect(changes.at(-1)).toEqual({ key, value: item.dataset["color"] });
    expect(colors.hasAttribute("data-open")).toBe(true);
  }
  edit({ boxColor: "#FF0000FF" });
  press("box-color");
  click(get('[data-testid="colorSelect.remove"]', HTMLElement));
  expect(changes.at(-1)).toEqual({ key: "boxColor", value: undefined });
  press("color");
  expect(document.querySelector('[data-testid="colorSelect.remove"]'), "a text always has a colour").toBeNull();
  mouseDown(document.body);
  expect(editor.colorState.selectFor.get()).toBeNull();
  expect(colors.hasAttribute("data-open")).toBe(false);
});

test("MC-text-049 the toolbar has no direction or indent control", () => {
  open();
  expect([...document.querySelectorAll<HTMLElement>('[data-testid="text.controlButton"]')].map((element) => element.dataset["kind"])).toEqual([
    "h1", "h2", "p1", "p2", "bold", "italic", "underline", "color", "highlight-color", "box-color", "align-left", "align-center", "align-right",
  ]);
});

test("the size list is marked as a former shadow control", () => {
  open();
  expect(get('[data-testid="text.fontSize"] select', HTMLSelectElement).hasAttribute("data-shadow")).toBe(true);
});
