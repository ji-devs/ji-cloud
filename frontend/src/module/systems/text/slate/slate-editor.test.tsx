// The adapter around React and Slate: ./slate-editor.tsx, driven as the text editor's state drives it.
// The golden values are what the shipped editor stored (contract/wire/fixtures/wysiwyg.json).
import { flush } from "solid-js";
import { Editor, Transforms } from "slate";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { golden } from "../testing";
import type { ThemeId } from "../../../../contract/index";
import { createMutable } from "../../../../lib/mutable";
import { confirm } from "../../../../ui/confirm/confirm";
import { FileInput } from "../../../../ui/file-input/file-input";
import { keyboardTargetOf } from "../../../../ui/hebrew-buttons/keyboard-target";
import { InputCheckbox } from "../../../../ui/input-checkbox/input-checkbox";
import { OrDivider } from "../../../../ui/or-divider/or-divider";
import { get, mount, stubBrowser, unmountAll } from "../../../../ui/overlay/testing";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { StepNav } from "../../../../ui/step-nav/step-nav";
import { PreviewBody } from "../../../shell/edit/entry/base/preview-body";
import type { WysiwygHandle } from "../state";
import type { ControlsChange, ControlsReport } from "../types";
import { WysiwygOutputRenderer } from "../wysiwyg-output-renderer";
import type { EditorBackbone } from "./editor-backbone";
import { SlateEditor } from "./slate-editor";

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

async function open(initial: string | null): Promise<Mounted> {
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

test.each(golden.editor.map((entry) => [entry.name, entry] as const))("stores what the shipped editor stored: %s", async (_name, entry) => {
  const editor = await open(entry.initial);
  const thrown: string[] = [];
  for (const op of entry.ops) {
    await editor.selectAll();
    try {
      if (op.type !== undefined) keyboardTargetOf(editable())?.setTextAtSelection(op.type);
      else editor.handle.setControlValue({ key: op.key, value: plain(op.value) } as ControlsChange);
    } catch (error) {
      thrown.push(error instanceof Error ? error.message : String(error));
    }
    await settle();
  }
  expect(thrown).toEqual(entry.thrown);
  expect(editor.changes).toEqual(entry.changes);
  if (entry.changes.length > 0) expect(editor.changes.at(-1)).toBe(entry.value);
  expect(errors).toEqual([]);
});

test("mounts focused, in the page's own DOM, with the marks of its paragraphs", async () => {
  const editor = await open(JSON.stringify({ version: "0.1.0", content: [{ align: "Center", children: [{ text: "Hi", element: "H2", italic: true }] }] }));
  expect(document.activeElement).toBe(editable());
  expect(editable().dataset["testid"]).toBe("moduleEditor.textEditor");
  const paragraph = get("[contenteditable=true] p", HTMLParagraphElement);
  expect(paragraph.getAttribute("attributes")).toBe("[object Object]");
  expect(paragraph.getAttribute("element")).toBe("[object Object]");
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

test("the report has the theme's H1 values for what the run has not, whatever its element (PB-Q-text-01)", async () => {
  const editor = await open(value("abc", "P1"));
  await editor.selectAll();
  expect(editor.reports.at(-1)).toMatchObject({ element: "P1", fontSize: 120, weight: 400, align: "Left", highlightColor: null, boxColor: null, italic: false, underline: false });
});

test("a box colour changes the value and is not reported until the next change (PB-Q-text-27)", async () => {
  const editor = await open(value("abc"));
  await editor.selectAll();
  const reports = editor.reports.length;
  editor.handle.setControlValue({ key: "boxColor", value: "#AFCBF4FF" });
  await settle();
  expect(JSON.parse(editor.changes.at(-1) ?? "")).toMatchObject({ boxColor: "#AFCBF4FF" });
  expect(editor.reports.length).toBe(reports);
  editor.handle.setControlValue({ key: "italic", value: true });
  await settle();
  expect(editor.reports.at(-1)).toMatchObject({ boxColor: "#AFCBF4FF", italic: true });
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
});

test("Ctrl+I and Ctrl+U are taken, Cmd is not (PB-Q-text-12)", async () => {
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
  press({ key: "u", metaKey: true });
  await settle();
  expect(editor.changes).toHaveLength(1);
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

test("a theme change after a keystroke shows with the next one (PB-Q-text-30)", async () => {
  const editor = await open(value("abc"));
  const host = get('[data-component="SlateEditor"]', HTMLElement);
  const wrapper = get('[data-component="SlateEditor"] > div', HTMLElement);
  const first = host.style.getPropertyValue("--h1-font");
  expect(first).not.toBe("");
  expect(wrapper.getAttribute("style") ?? "").toBe("");
  Transforms.select(editor.backbone.editor, { path: [0, 0], offset: 3 });
  editor.backbone.editor.insertText("d");
  await settle();
  expect(wrapper.style.getPropertyValue("--h1-font")).toBe(first);
  editor.theme.set("Chalkboard");
  flush();
  const second = host.style.getPropertyValue("--h1-font");
  expect(second).not.toBe(first);
  expect(wrapper.style.getPropertyValue("--h1-font")).toBe(first);
  editor.backbone.editor.insertText("e");
  await settle();
  expect(wrapper.style.getPropertyValue("--h1-font")).toBe(second);
});

test("unmounting takes React down, tells the owner once, and nothing is called after it", async () => {
  const editor = await open(value("abc"));
  const root = get('[data-component="SlateEditor"] > div > div', HTMLElement);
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

test("the page's <p> margins go while an editor is mounted, but not those a shadow root kept (PB-Q-text-08)", async () => {
  mount(() => (
    <>
      <p id="page">page</p>
      <OrDivider />
      <InputCheckbox label="a" error="wrong" />
      <StepNav label="b" />
      <PreviewBody />
      <FileInput onChange={() => {}} />
      <WysiwygOutputRenderer valueAsString={value("shown")} themeId="Blank" />
      <p id="marked" data-shadow="">marked</p>
    </>
  ));
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  void confirm({ message: "sure?" });
  dialogLimit("one\ntwo");
  flush();
  const editor = await open(value("abc"));
  const own = get("[contenteditable=true] p", HTMLParagraphElement);
  const margin = (element: Element): string => getComputedStyle(element).marginTop;
  const reached = (): Element[] => [...document.querySelectorAll("p")].filter((element) => margin(element) === "0px");
  expect(document.querySelectorAll("p").length).toBeGreaterThanOrEqual(13);
  expect(reached()).toEqual([get("#page", HTMLParagraphElement), own]);
  editor.dispose();
  flush();
  expect(reached()).toEqual([]);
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

test("MC-text-050 controls with no selection are the defaults of H1", async () => {
  const editor = await open(JSON.stringify({ version: "0.1.0", content: [{ align: "Right", children: [{ text: "abc", element: "P2", weight: 700, italic: true }] }] }));
  Transforms.insertText(editor.backbone.editor, "d", { at: { path: [0, 0], offset: 3 } });
  await settle();
  expect(editor.backbone.editor.selection).toBeNull();
  // Every key of the report (wysiwyg-base.ts:274-302), so that one left out or added shows.
  expect(editor.reports.at(-1)).toEqual({ element: "H1", font: "'Alef-bold'", color: "#272727", weight: 400, align: "Left", fontSize: 120, italic: false, underline: false, highlightColor: null, boxColor: null });
});
