// The three pages of the module editors: this one, module-page-grid-plain and module-page-preview.
import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ResizeInfo } from "../../lib/stage";
import { documentFonts } from "../../lib/themes";
import { ModulePageGridPlain } from "../module-page-grid-plain/module-page-grid-plain";
import { ModulePagePreview, PREVIEW_RESIZE_INFO } from "../module-page-preview/module-page-preview";
import { ModulePageGridResize } from "./module-page-grid-resize";

vi.mock(import("../../lib/themes"), async (original) => ({ ...(await original()), documentFonts: vi.fn() }));

const disconnect = vi.fn();
const loadFonts = vi.fn();
const loadAllFonts = vi.fn();
let fontsLoaded: () => void = () => undefined;
let dispose: (() => void) | undefined;

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe = vi.fn(); disconnect = disconnect; });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 960, 540));
  const loading = new Promise<void>((resolve) => {
    fontsLoaded = resolve;
  });
  loadFonts.mockReturnValue(loading);
  loadAllFonts.mockReturnValue(loading);
  vi.mocked(documentFonts).mockReturnValue({ loadFonts, loadFontsFirst: loadFonts, loadAllFonts });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("style");
  vi.clearAllMocks();
});
function mount(ui: () => JSX.Element): Element {
  dispose = render(ui, document.body);
  flush();
  const root = document.body.firstElementChild;
  if (root === null) throw new Error("no page");
  return root;
}

it("grid-resize reports the stage, writes it on :root, hides itself until all fonts are loaded, and stops on unmount", async () => {
  const infos: ResizeInfo[] = [];
  const root = mount(() => <ModulePageGridResize scrollable onModuleResize={(info) => infos.push(info)} />);
  expect(infos).toMatchObject([{ x: 10, y: 20, width: 960, height: 540 }]);
  expect(document.documentElement.style.getPropertyValue("--content-width")).toBe("960px");
  expect(root.hasAttribute("data-scrollable")).toBe(true);
  expect(root.hasAttribute("data-fontsloaded")).toBe(false);
  expect(loadAllFonts).toHaveBeenCalledTimes(1);
  fontsLoaded();
  await Promise.resolve();
  flush();
  expect(root.hasAttribute("data-fontsloaded")).toBe(true);
  dispose?.();
  dispose = undefined;
  expect(disconnect).toHaveBeenCalledTimes(1);
});

it.each([
  ["Chrome", true],
  ["another browser", false],
])("grid-resize in %s: a drag from an empty place selects nothing: %s", async (_name, confined) => {
  // The browser is recognized when the module loads.
  vi.resetModules();
  Reflect.deleteProperty(ShadowRoot.prototype, "getSelection");
  if (confined) Object.defineProperty(ShadowRoot.prototype, "getSelection", { value: () => null, configurable: true });
  const { ModulePageGridResize: Page } = await import("./module-page-grid-resize");
  const themes = await import("../../lib/themes");
  vi.mocked(themes.documentFonts).mockReturnValue({ loadFonts, loadFontsFirst: loadFonts, loadAllFonts });
  const root = mount(() => (
    <Page
      sidebar={<section id="section"><p id="words">words</p></section>}
      main={<div id="empty"><p id="text">text</p><input id="field" /><div contenteditable="true"><i id="edited" /></div></div>}
    />
  ));
  const selects = (selector: string, release?: string, button = 0): boolean => {
    const target = selector === "" ? root : root.querySelector(selector);
    target?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button }));
    if (release !== undefined) window.dispatchEvent(new Event(release));
    return target?.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true })) ?? false;
  };
  for (const empty of ["", "aside", "#section", "main", "header", "footer", '[data-testid="moduleEditor.stage"]', "#empty"]) {
    expect([empty, selects(empty)]).toEqual([empty, !confined]);
  }
  for (const allowed of ["#words", "#text", "#field", "#edited"]) expect([allowed, selects(allowed)]).toEqual([allowed, true]);
  for (const release of ["mouseup", "dragend", "contextmenu", "blur"]) expect([release, selects("#empty", release)]).toEqual([release, true]);
  expect(selects("#empty", undefined, 2)).toBe(true);
  // The press takes the focus from another element, whose blur is not the window's.
  const field = root.querySelector<HTMLElement>("#field");
  field?.focus();
  root.querySelector("#empty")?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  field?.blur();
  expect(root.querySelector("#empty")?.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true }))).toBe(!confined);
  // What was pressed is gone when the selection starts: the stage under it decides nothing.
  const gone = root.querySelector("#empty");
  gone?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  const under = gone?.parentElement;
  gone?.remove();
  expect(under?.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true }))).toBe(!confined);
  Reflect.deleteProperty(ShadowRoot.prototype, "getSelection");
});

it("grid-resize in Safari: a press on the stage and a double click beside it mark nothing, another place does", async () => {
  vi.resetModules();
  Reflect.deleteProperty(ShadowRoot.prototype, "getSelection");
  vi.stubGlobal("GestureEvent", class {});
  const { ModulePageGridResize: Page } = await import("./module-page-grid-resize");
  const themes = await import("../../lib/themes");
  vi.mocked(themes.documentFonts).mockReturnValue({ loadFonts, loadFontsFirst: loadFonts, loadAllFonts });
  const root = mount(() => <Page sidebar={<section id="section" />} header={<b id="head" />} main={<div id="empty"><p id="text">text</p><input id="field" /></div>} />);
  const selects = (selector: string, detail: number): boolean => {
    const target = root.querySelector(selector);
    target?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, detail }));
    return target?.dispatchEvent(new Event("selectstart", { bubbles: true, cancelable: true })) ?? false;
  };
  for (const place of ["main", "footer"]) expect([place, selects(place, 1), selects(place, 2)]).toEqual([place, true, false]);
  for (const place of ['[data-testid="moduleEditor.stage"]', "#empty"]) expect([place, selects(place, 1), selects(place, 2)]).toEqual([place, false, false]);
  for (const place of ["#section", "#head", "#text", "#field"]) expect([place, selects(place, 2)]).toEqual([place, true]);
  vi.unstubAllGlobals();
});

it("grid-resize in Firefox: a double click beside the stage marks nothing on it and takes the focus from it, but marks the nearest words elsewhere", async () => {
  vi.resetModules();
  Reflect.deleteProperty(ShadowRoot.prototype, "getSelection");
  const { ModulePageGridResize: Page } = await import("./module-page-grid-resize");
  const themes = await import("../../lib/themes");
  vi.mocked(themes.documentFonts).mockReturnValue({ loadFonts, loadFontsFirst: loadFonts, loadAllFonts });
  const root = mount(() => <Page header={<b id="head">head</b>} main={<><p id="text">text</p><input id="field" /></>} />);
  const marks = (nearest: string, pressed: string, detail: number): boolean => {
    document.getSelection()?.collapse(root.querySelector(nearest), 0);
    return root.querySelector(pressed)?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, detail })) ?? false;
  };
  expect([marks("#text", "main", 1), marks("#text", "main", 2), marks("#text", "main", 3)]).toEqual([true, false, false]);
  expect([marks("#head", "main", 2), marks("#text", "#text", 2), marks("#text", "#head", 2), marks("#text", "footer", 2)]).toEqual([true, true, true, true]);
  const field = root.querySelector<HTMLInputElement>("#field");
  field?.focus();
  expect([marks("#text", "footer", 2), document.activeElement === field]).toEqual([true, true]);
  expect([marks("#text", "main", 2), document.activeElement === document.body]).toEqual([false, true]);
});

it("grid-resize loads only the named fonts", () => {
  mount(() => <ModulePageGridResize fontFamilies={["Rubik"]} />);
  expect(loadFonts).toHaveBeenCalledExactlyOnceWith(["Rubik"]);
  expect(loadAllFonts).not.toHaveBeenCalled();
});

it("grid-plain loads the fonts and shows its sections at once", () => {
  mount(() => <ModulePageGridPlain main={<p>main</p>} overlay={<i>overlay</i>} />);
  expect(loadAllFonts).toHaveBeenCalledTimes(1);
  expect(document.body.textContent).toBe("mainoverlay");
});

it("preview reports a stage of -1 once", () => {
  const onModuleResize = vi.fn();
  mount(() => <ModulePagePreview onModuleResize={onModuleResize} />);
  expect(onModuleResize).toHaveBeenCalledExactlyOnceWith(PREVIEW_RESIZE_INFO);
  expect(new Set(Object.values(PREVIEW_RESIZE_INFO))).toEqual(new Set([-1]));
});
