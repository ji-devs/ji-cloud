// The adapter around React and Slate: ./slate-editor.tsx, driven as the text editor's state drives it.
// The golden values are what the shipped editor stored (contract/wire/fixtures/wysiwyg.json).
import { flush } from "solid-js";
import { Editor, Transforms } from "slate";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { golden } from "../testing";
import type { ThemeId } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { themeConfig } from "../../../../lib/themes";
import { keyboardTargetOf } from "../../../../ui/hebrew-buttons/keyboard-target";
import { get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import type { WysiwygHandle } from "../state";
import { fontFromCss, fontToCss, type ControlsChange, type ControlsReport } from "../types";
import type { EditorBackbone } from "./editor-backbone";
import { SlateEditor } from "./slate-editor";

const noticeMock = vi.hoisted(() => vi.fn());
vi.mock("../../../../ui/toasts/toasts", () => ({ notice: noticeMock }));
const made = vi.hoisted(() => ({ backbones: [] as unknown[] }));
vi.mock("./editor-backbone", async (original) => {
  const real = await original<typeof import("./editor-backbone")>();
  return {
    ...real,
    EditorBackbone: class extends real.EditorBackbone {
      constructor() {
        super();
        made.backbones.push(this);
      }
    },
  };
});

const errors: unknown[] = [];
const onWindowError = (event: ErrorEvent): void => {
  event.preventDefault();
  errors.push(event.error);
};

beforeEach(() => {
  stubBrowser();
  // jsdom has no isContentEditable, which Slate asks for.
  Object.defineProperty(HTMLElement.prototype, "isContentEditable", {
    configurable: true,
    get(this: HTMLElement) {
      return this.closest("[contenteditable=true]") !== null;
    },
  });
  window.addEventListener("error", onWindowError);
});
afterEach(async () => {
  unmountAll();
  await Promise.resolve();
  Reflect.deleteProperty(HTMLElement.prototype, "isContentEditable");
  window.removeEventListener("error", onWindowError);
  made.backbones.length = 0;
  errors.length = 0;
  vi.unstubAllGlobals();
});

interface Mounted {
  handle: WysiwygHandle;
  backbone: EditorBackbone;
  changes: string[];
  reports: ControlsReport[];
  blurs: () => number;
  unmounted: () => number;
  dispose: () => void;
  theme: { set(theme: ThemeId): void };
  selectAll(): Promise<void>;
}

const editable = (): HTMLElement => get("[contenteditable=true]", HTMLElement);
/** Slate reports its changes in a microtask, and React renders in it. */
const settle = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
  flush();
};

async function open(initial: string | null, lockedNotice?: string): Promise<Mounted> {
  const theme = createMutable<ThemeId>("Blank");
  const changes: string[] = [];
  const reports: ControlsReport[] = [];
  let blurs = 0;
  let unmounts = 0;
  let handle: WysiwygHandle | undefined;
  const { dispose } = mount(() => (
    <SlateEditor
      themeId={theme.signal()}
      elementDefault="H1"
      lockedNotice={lockedNotice}
      onMount={(api) => {
        handle = api;
        if (initial === null) api.clearValue();
        else api.setValueAsString(initial);
      }}
      onUnmount={() => { unmounts += 1; }}
      onControlsChange={(report) => reports.push(report)}
      onChange={(value) => changes.push(value)}
      onBlur={() => { blurs += 1; }}
    />
  ));
  await settle();
  const backbone = made.backbones.at(-1) as EditorBackbone;
  if (handle === undefined) throw new Error("the editor did not mount");
  return {
    handle, backbone, changes, reports, dispose, theme,
    blurs: () => blurs,
    unmounted: () => unmounts,
    selectAll: async () => {
      Transforms.select(backbone.editor, Editor.range(backbone.editor, []));
      await settle();
    },
  };
}

const value = (text: string, element = "H1"): string => JSON.stringify({ version: "0.1.0", content: [{ children: [{ text, element }] }] });

const plain = (stored: unknown): unknown => (typeof stored === "object" && stored !== null && "$undefined" in stored ? undefined : stored);

/** With precomposed letters, as in the golden file. */
const SHALOM = "Shalom \uFB2A\u05B8\u05DC\uFB4B\u05DD";
/** Where this editor stores something else on purpose: "align left" is kept, and a text style takes every format away. */
const storesElse: Readonly<Record<string, readonly string[]>> = {
  "control-align-left": [`{"version":"0.1.0","content":[{"children":[{"text":"${SHALOM}","element":"H1"}],"align":"Left"}]}`],
  "element-resets-leaf-marks": [
    `{"version":"0.1.0","content":[{"children":[{"text":"${SHALOM}","element":"H1","italic":true}]}]}`,
    `{"version":"0.1.0","content":[{"children":[{"text":"${SHALOM}","element":"H1","italic":true,"color":"#FF0000FF"}]}]}`,
    `{"version":"0.1.0","content":[{"children":[{"text":"${SHALOM}","element":"P1"}]}]}`,
  ],
};

test.each(golden.editor.map((entry) => [entry.name, entry] as const))("stores what the shipped editor stored: %s", async (_name, entry) => {
  const editor = await open(entry.initial);
  for (const op of entry.ops) {
    await editor.selectAll();
    if (op.type !== undefined) keyboardTargetOf(editable())?.setTextAtSelection(op.type);
    else editor.handle.setControlValue({ key: op.key, value: plain(op.value) } as ControlsChange);
    await settle();
  }
  const expected = storesElse[entry.name] ?? entry.changes;
  expect(editor.changes).toEqual(expected);
  if (expected === entry.changes && expected.length > 0) expect(editor.changes.at(-1)).toBe(entry.value);
  expect(errors).toEqual([]);
});

test("mounts focused, in the page's own DOM, with the marks of its paragraphs", async () => {
  const editor = await open(JSON.stringify({ version: "0.1.0", content: [{ align: "Center", children: [{ text: "Hi", element: "H2", italic: true }] }] }));
  expect(document.activeElement).toBe(editable());
  expect(editable().dataset["testid"]).toBe("moduleEditor.textEditor");
  const paragraph = get("[contenteditable=true] p", HTMLParagraphElement);
  expect(paragraph.dataset["slateNode"]).toBe("element");
  expect(paragraph.hasAttribute("element")).toBe(false);
  expect(paragraph.dir).toBe("auto");
  expect(paragraph.style.textAlign).toBe("center");
  const run = get("[contenteditable=true] p span[data-slate-leaf]", HTMLSpanElement);
  expect(run.getAttribute("type")).toBe("H2");
  expect(run.style.fontStyle).toBe("italic");
  expect(editable().textContent).toBe("Hi");
  expect(editor.changes).toEqual([]);
});

test("MC-text-044 a value set on a mounted editor does not change the visible text, and the next change is made from the old text (PB-Q-text-14)", async () => {
  const editor = await open(value("first"));
  editor.handle.setValueAsString(JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "second", element: "H1" }] }], boxColor: "#AFCBF4FF" }));
  await settle();
  expect(editable().textContent).toBe("first");
  expect(editor.changes).toEqual([]);
  Transforms.insertText(editor.backbone.editor, "!", { at: { path: [0, 0], offset: 5 } });
  await settle();
  expect(editor.changes).toEqual([JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "first!", element: "H1" }] }], boxColor: "#AFCBF4FF" })]);
});

test("each keystroke is one change; a move of the caret reports the controls only", async () => {
  const editor = await open(value(""));
  Transforms.select(editor.backbone.editor, { path: [0, 0], offset: 0 });
  await settle();
  const reports = editor.reports.length;
  expect(reports).toBeGreaterThan(0);
  expect(editor.changes).toEqual([]);
  for (const letter of "abc") {
    editor.backbone.editor.insertText(letter);
    await settle();
  }
  expect(editor.changes).toEqual([value("a"), value("ab"), value("abc")]);
  expect(editor.reports.length).toBe(reports + 3);
});

test("the report has the theme's values for what the run has not, by its own style", async () => {
  const editor = await open(value("abc", "P1"));
  await editor.selectAll();
  const { fontSize } = themeConfig("Blank").textEditor.p1;
  expect(fontSize).not.toBe(120);
  expect(editor.reports.at(-1)).toMatchObject({ element: "P1", fontSize, weight: 400, align: "Left", highlightColor: null, boxColor: null, italic: false, underline: false });
  editor.handle.setControlValue({ key: "fontSize", value: 120 });
  await settle();
  expect(JSON.parse(editor.changes.at(-1) ?? "")).toMatchObject({ content: [{ children: [{ fontSize: 120 }] }] });
  editor.handle.setControlValue({ key: "fontSize", value: fontSize });
  await settle();
  expect(editor.changes.at(-1)).toBe(value("abc", "P1"));
});

test("the theme's own font and colour are not stored with the text", async () => {
  const editor = await open(value("abc"));
  await editor.selectAll();
  const theme = themeConfig("Blank");
  editor.handle.setControlValue({ key: "font", value: fontToCss(fontFromCss(theme.fontFamilies[theme.textEditor.h1.fontFamily] ?? "")) });
  editor.handle.setControlValue({ key: "color", value: `${(theme.colors[theme.textEditor.h1.fontColor] ?? "").toUpperCase()}FF` });
  await settle();
  expect(editor.changes).toEqual([]);
});

test("without an alignment the report has the side the letters start on", async () => {
  const editor = await open(value("(1) שלום abc"));
  expect(editor.reports.at(-1)).toMatchObject({ align: "Right" });
  await editor.selectAll();
  editor.handle.setControlValue({ key: "align", value: "Left" });
  await settle();
  expect(editor.reports.at(-1)).toMatchObject({ align: "Left" });
  expect(get("[contenteditable=true] p", HTMLElement).style.textAlign).toBe("left");
});

test("a box colour shows at once, in the text and in the report", async () => {
  const editor = await open(value("abc"));
  await editor.selectAll();
  editor.handle.setControlValue({ key: "boxColor", value: "#AFCBF4FF" });
  expect(JSON.parse(editor.changes.at(-1) ?? "")).toMatchObject({ boxColor: "#AFCBF4FF" });
  expect(editor.reports.at(-1)).toMatchObject({ boxColor: "#AFCBF4FF" });
  const host = get('[data-component="SlateEditor"]', HTMLElement);
  expect(host.style.backgroundColor).not.toBe("");
  editor.handle.setControlValue({ key: "boxColor", value: undefined });
  expect(host.style.backgroundColor).toBe("");
});

function focusOut(to: Element | null): void {
  // React 17 listens for focusout.
  editable().dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: to }));
}

test("leaving for the toolbar or the Hebrew keyboard keeps the editing, anything else ends it", async () => {
  const editor = await open(value("abc"));
  for (const [name, count] of [["TextEditorControls", 0], ["HebrewKeyboard", 0], ["Other", 1]] as const) {
    const outer = document.createElement("div");
    outer.dataset["component"] = name;
    const inner = outer.appendChild(document.createElement("button"));
    document.body.appendChild(outer);
    focusOut(inner);
    expect(editor.blurs(), name).toBe(count);
  }
  focusOut(null);
  expect(editor.blurs()).toBe(2);
});

test("once the focus is in the toolbar, a press elsewhere ends the editing", async () => {
  const editor = await open(value("abc"));
  const place = (name: string): HTMLElement => {
    const outer = document.createElement("div");
    outer.dataset["component"] = name;
    document.body.appendChild(outer);
    return outer.appendChild(document.createElement("button"));
  };
  const toolbar = place("TextEditorControls");
  const stage = place("Other");
  const press = (target: Element): boolean => target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  press(stage);
  expect(editor.blurs(), "the text has the focus: its blur ends the editing").toBe(0);
  toolbar.focus();
  press(toolbar);
  press(editable());
  press(place("HebrewInputsClosablePopup"));
  expect(editor.blurs()).toBe(0);
  press(stage);
  expect(editor.blurs()).toBe(1);
});

test("a control after a blur acts on the selection the blur left", async () => {
  const editor = await open(value("Hello world"));
  Transforms.select(editor.backbone.editor, { anchor: { path: [0, 0], offset: 0 }, focus: { path: [0, 0], offset: 5 } });
  await settle();
  // Slate ignores a blur while it writes the selection into the page, which a timer ends.
  await new Promise((resolve) => { setTimeout(resolve); });
  const toolbar = document.createElement("div");
  toolbar.dataset["component"] = "TextEditorControls";
  document.body.appendChild(toolbar);
  focusOut(toolbar);
  Transforms.deselect(editor.backbone.editor);
  await settle();
  editor.handle.setControlValue({ key: "weight", value: 700 });
  await settle();
  expect(JSON.parse(editor.changes.at(-1) ?? "")).toMatchObject({ content: [{ children: [{ text: "Hello", weight: 700 }, { text: " world" }] }] });
});

test("the Hebrew keyboard types at the selection and erases as Backspace does", async () => {
  const editor = await open(value("abc"));
  const target = keyboardTargetOf(editable());
  Transforms.select(editor.backbone.editor, { path: [0, 0], offset: 3 });
  target?.setTextAtSelection("ש");
  target?.triggerBackspace();
  target?.triggerBackspace();
  await settle();
  expect(editor.changes.at(-1)).toBe(value("ab"));
  await editor.selectAll();
  target?.triggerBackspace();
  await settle();
  expect(editor.changes.at(-1)).toBe(value(""));
  target?.setTextAtSelection("א");
  target?.setTextAtSelection("\n");
  target?.setTextAtSelection("ב");
  await settle();
  expect(JSON.parse(editor.changes.at(-1) ?? "")).toMatchObject({ content: [{ children: [{ text: "א" }] }, { children: [{ text: "ב" }] }] });
});

test("the shortcuts work with Ctrl and Cmd, with Caps Lock and with a Hebrew layout", async () => {
  const editor = await open(value("abc"));
  await editor.selectAll();
  const press = (init: KeyboardEventInit): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
    editable().dispatchEvent(event);
    return event;
  };
  expect(press({ key: "i", ctrlKey: true }).defaultPrevented).toBe(true);
  await settle();
  expect(JSON.parse(editor.changes.at(-1) ?? "")).toMatchObject({ content: [{ children: [{ italic: true }] }] });
  press({ key: "U", code: "KeyU", metaKey: true });
  press({ key: "נ", code: "KeyB", ctrlKey: true });
  await settle();
  const formatted = editor.changes.at(-1) ?? "";
  expect(JSON.parse(formatted)).toMatchObject({ content: [{ children: [{ italic: true, underline: true, weight: 700 }] }] });
  expect(press({ key: "I", code: "KeyI", ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
  expect(press({ key: "i", code: "KeyI" }).defaultPrevented).toBe(false);
  await settle();
  expect(editor.changes.at(-1)).toBe(formatted);
});

test("text that is no JSON throws at the caller, who keeps the editor", async () => {
  const editor = await open(value("abc"));
  expect(() => editor.handle.setValueAsString("{")).toThrow(SyntaxError);
  expect(editable().textContent).toBe("abc");
});

test("a stored value Slate refuses is one uncaught error and an empty box", async () => {
  await open('{"version":"0.1.0"}');
  expect(errors).toHaveLength(1);
  expect(String(errors[0])).toContain("[Slate] initialValue is invalid!");
  expect(document.querySelector("[contenteditable=true]")).toBeNull();
});

test("what a listener throws does not stop the editor", async () => {
  mount(() => (
    <SlateEditor themeId="Blank" elementDefault="H1" onMount={(api) => api.setValueAsString(value("a"))} onUnmount={() => {}}
      onControlsChange={() => { throw new Error("report"); }} onChange={() => { throw new Error("change"); }} onBlur={() => {}} />
  ));
  await settle();
  const { editor } = made.backbones.at(-1) as EditorBackbone;
  Transforms.select(editor, { path: [0, 0], offset: 1 });
  editor.insertText("b");
  await settle();
  expect(errors.map(String)).toEqual(expect.arrayContaining(["Error: report", "Error: change"]));
  expect(editable().textContent).toBe("ab");
});

test("a theme change shows at once, also after a keystroke", async () => {
  const editor = await open(value("abc"));
  const host = get('[data-component="SlateEditor"]', HTMLElement);
  const first = host.style.getPropertyValue("--h1-font");
  expect(first).not.toBe("");
  Transforms.select(editor.backbone.editor, { path: [0, 0], offset: 3 });
  editor.backbone.editor.insertText("d");
  await settle();
  editor.theme.set("Chalkboard");
  flush();
  expect(host.style.getPropertyValue("--h1-font")).not.toBe(first);
});

test("unmounting takes React down, tells the owner once, and nothing is called after it", async () => {
  const editor = await open(value("abc"));
  const root = get('[data-component="SlateEditor"] > div', HTMLElement);
  expect(root.childNodes.length).toBe(1);
  editor.dispose();
  flush();
  await settle();
  expect(editor.unmounted()).toBe(1);
  expect(root.childNodes.length).toBe(0);
  Transforms.insertText(editor.backbone.editor, "x", { at: { path: [0, 0], offset: 0 } });
  await settle();
  expect(editor.changes).toEqual([]);
  expect(editor.blurs()).toBe(0);
  expect(errors).toEqual([]);
});

test("selectAll selects the letters of the page", async () => {
  const editor = await open(value("abc"));
  editor.handle.selectAll();
  expect(String(window.getSelection())).toContain("abc");
});

test("a box colour set after a cleared one is stored last, wherever the first one was", async () => {
  const content = [{ children: [{ text: "abc", element: "H1" }] }];
  const editor = await open(JSON.stringify({ boxColor: "#FF0000FF", version: "0.1.0", content }));
  editor.handle.setControlValue({ key: "boxColor", value: undefined });
  Transforms.insertText(editor.backbone.editor, "d", { at: { path: [0, 0], offset: 3 } });
  await settle();
  editor.handle.setControlValue({ key: "boxColor", value: "#00FF00FF" });
  expect(editor.changes.at(-1)).toBe(JSON.stringify({ version: "0.1.0", content: [{ children: [{ text: "abcd", element: "H1" }] }], boxColor: "#00FF00FF" }));
});

test("a control after a blur changes nothing once Slate's element is gone", async () => {
  const editor = await open(value("abc"));
  await editor.selectAll();
  await new Promise((resolve) => { setTimeout(resolve); });
  focusOut(null);
  editable().setAttribute("contenteditable", "false");
  expect(() => editor.handle.setControlValue({ key: "boxColor", value: "#00FF00FF" })).toThrow(TypeError);
  expect(editor.changes).toEqual([]);
});

test("MC-text-050 controls with no selection are those of the first letters", async () => {
  const editor = await open(JSON.stringify({ version: "0.1.0", content: [{ align: "Right", children: [{ text: "abc", element: "P2", weight: 700, italic: true }] }] }));
  Transforms.insertText(editor.backbone.editor, "d", { at: { path: [0, 0], offset: 3 } });
  await settle();
  expect(editor.backbone.editor.selection).toBeNull();
  const { fontSize } = themeConfig("Blank").textEditor.p2;
  // Every key of the report (wysiwyg-base.ts:274-302), so that one left out or added shows.
  expect(editor.reports.at(-1)).toEqual({ element: "P2", font: "'Alef-Regular'", color: "#272727", weight: 700, align: "Right", fontSize, italic: true, underline: false, highlightColor: null, boxColor: null });
});

test("a locked text is styled as a whole, keeps its letters and says why once", async () => {
  const { handle, backbone, changes } = await open(value("Shalom"), "Write it elsewhere");
  handle.setControlValue({ key: "italic", value: true });
  await settle();
  expect(changes.at(-1)).toContain('"text":"Shalom","element":"H1","italic":true');
  // At a caret too.
  Transforms.collapse(backbone.editor);
  handle.setControlValue({ key: "underline", value: true });
  await settle();
  const styled = changes.at(-1);
  expect(styled).toContain('"text":"Shalom","element":"H1","italic":true,"underline":true');
  const typed = new InputEvent("beforeinput", { bubbles: true, cancelable: true, inputType: "insertText", data: "x" });
  editable().dispatchEvent(typed);
  expect(typed.defaultPrevented).toBe(true);
  backbone.editor.insertText("x");
  backbone.editor.deleteBackward("character");
  keyboardTargetOf(editable())?.setTextAtSelection("x");
  keyboardTargetOf(editable())?.triggerBackspace();
  await settle();
  expect(changes.at(-1)).toBe(styled);
  expect(noticeMock.mock.calls).toEqual([["Write it elsewhere"]]);
});
