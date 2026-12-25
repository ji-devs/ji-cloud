import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Image, ThemeId } from "../../../../../contract/index";
import { createAsyncLoader } from "../../../../../lib/async-loader";
import { memoryBodyExt } from "../../../../../lib/module-body/memory";
import { createMutable } from "../../../../../lib/mutable";
import { canUseTheme } from "../../../../../lib/paywall";
import { OverlayContainer } from "../../../../../ui/overlay-container/overlay-container";
import type { MenuTabKind } from "../../../../../ui/tabs/state";
import { saveHistory } from "../../../../shell/edit/entry/actions";
import { createHistoryState } from "../../../../shell/edit/history/state";
import { ASSET, fakeApi, JIG_ID, MODULE, RAW, settle } from "../../../../shell/edit/testing";
import { setLayer } from "../../../../systems/backgrounds/actions";
import { ImageTag } from "../../../../systems/image-search/tag";
import { createTestBase, type TestBaseOptions } from "../testing";
import type { CustomBackgroundState } from "./custom-background/state";
import { createThemeBackground } from "./state";
import { ThemeBackground } from "./theme-background";

vi.mock("../../../../../lib/paywall", async (original) => ({ ...(await original<object>()), canUseTheme: vi.fn(() => true) }));

const IMAGE: Image = { id: "44444444-4444-4444-4444-444444444444", lib: "Global", kind: "png" };
const RED = { r: 255, g: 0, b: 0, a: 255 };

let dispose: (() => void) | undefined;
let requests: { method: string; path: string; body: string; signal: AbortSignal }[] = [];
beforeEach(() => {
  requests = [];
  vi.mocked(canUseTheme).mockReturnValue(true);
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal("IntersectionObserver", class { observe(): void {} disconnect(): void {} });
  vi.stubGlobal("fetch", async (input: Request | string, init: RequestInit = {}) => {
    const request = typeof input === "string" ? new Request(input, init) : input;
    requests.push({ method: request.method, path: new URL(request.url).pathname, body: await request.clone().text(), signal: init.signal ?? request.signal });
    // The searches never answer.
    return request.method === "PATCH" ? new Response(null, { status: 204 }) : new Promise<Response>(() => undefined);
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function mount(options: TestBaseOptions = {}) {
  const test = createTestBase(options);
  const tabKind = createMutable<MenuTabKind | undefined>(undefined);
  const state = createThemeBackground(test.base, tabKind);
  dispose = render(() => [<ThemeBackground state={state} />, <OverlayContainer />], document.body);
  flush();
  const dialog = () => {
    const open = state.customBackground.get();
    if (open === null) throw new Error("no dialog");
    return open;
  };
  return { ...test, tabKind, state, dialog };
}
const find = (testId: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (element === null) throw new Error(`no ${testId}`);
  return element;
};
const has = (testId: string): boolean => document.querySelector(`[data-testid="${testId}"]`) !== null;
function click(element: HTMLElement | null | undefined): void {
  if (element === null || element === undefined) throw new Error("nothing to click");
  element.click();
  flush();
}
const otherTheme = (): HTMLElement | null => document.querySelector('[data-component="ThemeSelectorOption"]:not([data-selected])');
const clickTab = (at: number): void => click(document.querySelectorAll<HTMLElement>('[data-component="MenuTabWithTitle"]')[at]);
/** The search shows its title line once the image styles are there. */
function showSearch(dialog: CustomBackgroundState): void {
  dialog.tab.get().images.styles.set([]);
  flush();
}
const patches = () => requests.filter(({ method }) => method === "PATCH");

it("pushes a new theme to the module's history and gives it to the JIG; undo is the module's alone", async () => {
  const { base, saves, saved } = mount();
  click(otherTheme());
  await settle();
  expect(saves).toHaveLength(1);
  const theme = saved()?.theme;
  expect(theme).not.toBe("Chalkboard");
  expect(base.getTheme().get()).toBe(theme);
  expect(patches().map(({ path, body }) => [path, JSON.parse(body)])).toEqual([[`/v1/jig/${ASSET}`, { theme }]]);
  base.history.undo();
  await settle();
  expect(saved()?.theme).toBe("Chalkboard");
  expect(patches()).toHaveLength(1);
});

it("saves the module before the JIG", async () => {
  const sent = fakeApi();
  const save = saveHistory(false, { body: memoryBodyExt, saveLoader: createAsyncLoader(), screenshotLoader: createAsyncLoader(), assetId: JIG_ID, moduleId: MODULE, hasFailed: false });
  const history = createHistoryState(RAW, save, () => undefined);
  const { base } = createTestBase();
  const setTheme = (theme: ThemeId): void => history.pushModify(({ content }) => {
    if (content !== null) content.base.theme = theme;
  });
  createThemeBackground({ ...base, setTheme }, createMutable<MenuTabKind | undefined>(undefined)).themeSelector.callbacks.onChange("Blank");
  await settle();
  expect(sent.map(({ method, path }) => [method, path])).toEqual([
    ["PATCH", expect.stringContaining("/module/draft/")],
    ["PATCH", `/v1/jig/${ASSET}`],
  ]);
});

it("sends no JIG request for the theme of another asset", async () => {
  const { saves } = mount({ assetId: { resourceId: ASSET } });
  click(otherTheme());
  await settle();
  expect(saves).toHaveLength(1);
  expect(patches()).toEqual([]);
});

it("changes nothing for a theme the plan does not include", async () => {
  vi.mocked(canUseTheme).mockReturnValue(false);
  const { base, saves } = mount();
  click(otherTheme());
  await settle();
  expect(base.getTheme().get()).toBe("Chalkboard");
  expect(saves).toEqual([]);
  expect(patches()).toEqual([]);
});

it("opens the dialog in the place of the themes, on the background tab, and closes it", () => {
  const { tabKind } = mount();
  expect(tabKind.get()).toBeUndefined();
  click(find("design.fromScratch"));
  expect(has("design.backgroundModal")).toBe(true);
  expect(otherTheme()).toBeNull();
  expect(tabKind.get()).toBe("background-image");
  clickTab(1);
  expect(tabKind.get()).toBe("overlay");
  click(find("design.backgroundModalClose"));
  expect(has("design.backgroundModal")).toBe(false);
  expect(otherTheme()).not.toBeNull();
  expect(tabKind.get()).toBeUndefined();
});

it("puts a chosen colour or image on layer 1 and a chosen overlay on layer 2, each as one undo step", () => {
  const { base, saves, saved, dialog } = mount();
  click(find("design.fromScratch"));
  dialog().colors.onSelect?.(RED);
  expect(saved()?.backgrounds).toEqual({ layer_1: { Color: RED }, layer_2: null });
  dialog().colors.onSelect?.(null);
  expect(saved()?.backgrounds.layer_1).toEqual({ Color: null });
  dialog().tab.get().images.callbacks.onSelect?.(IMAGE);
  expect(saved()?.backgrounds).toEqual({ layer_1: { Image: IMAGE }, layer_2: null });
  clickTab(1);
  dialog().tab.get().images.callbacks.onSelect?.(IMAGE);
  expect(saved()?.backgrounds).toEqual({ layer_1: { Image: IMAGE }, layer_2: { Image: IMAGE } });
  dialog().tab.get().images.callbacks.onSelect?.(null);
  expect(saved()?.backgrounds).toEqual({ layer_1: { Image: IMAGE }, layer_2: null });
  clickTab(0);
  dialog().tab.get().images.callbacks.onSelect?.(null);
  expect(saved()?.backgrounds).toEqual({ layer_1: null, layer_2: null });
  expect(saves).toHaveLength(6);
  base.history.undo();
  expect(saved()?.backgrounds.layer_1).toEqual({ Image: IMAGE });
});

it("removes the overlay with the trash button, which saves nothing when there is none", () => {
  const { base, saves, saved, dialog } = mount();
  setLayer(base.getBackgrounds(), "One", { Color: RED });
  setLayer(base.getBackgrounds(), "Two", { Image: IMAGE });
  click(find("design.fromScratch"));
  showSearch(dialog());
  expect(has("design.removeOverlay")).toBe(false);
  clickTab(1);
  showSearch(dialog());
  expect(has("design.fillColor")).toBe(false);
  click(find("design.removeOverlay"));
  expect(saved()?.backgrounds).toEqual({ layer_1: { Color: RED }, layer_2: null });
  click(find("design.removeOverlay"));
  expect(saves).toHaveLength(3);
});

it("opens and closes the colour picker with the button, and closes it with its own", () => {
  const { dialog, saved } = mount();
  click(find("design.fromScratch"));
  showSearch(dialog());
  expect(has("design.colorPicker")).toBe(false);
  click(find("design.fillColor"));
  expect(has("design.colorPicker")).toBe(true);
  click(document.querySelectorAll<HTMLElement>('[data-testid="design.colorPicker"] [data-component="ColorSelectItem"]')[0]);
  expect(saved()?.backgrounds.layer_1).toHaveProperty("Color");
  expect(has("design.colorPicker")).toBe(true);
  click(find("design.fillColor"));
  expect(has("design.colorPicker")).toBe(false);
  click(find("design.fillColor"));
  click(find("design.colorClose"));
  expect(has("design.colorPicker")).toBe(false);
});

it("puts the colour picker at the button's right, and 10 px to its left where the window ends", () => {
  let left = 500;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.dataset["component"] === "OverlayContent" ? new DOMRect(0, 0, 100, 50) : new DOMRect(left, 100, 80, 20);
  });
  const { dialog } = mount();
  click(find("design.fromScratch"));
  const pickerLeft = (): string | undefined => {
    showSearch(dialog());
    return document.querySelector<HTMLElement>('[data-component="OverlayContent"]')?.style.left;
  };
  // "rt" takes no margin until the box is flipped (PB-T070-ui-content-anchor-rt).
  expect(pickerLeft()).toBe("580px");
  left = window.innerWidth - 80;
  clickTab(0);
  expect(pickerLeft()).toBe(`${left - 110}px`);
});

it("asks for backgrounds with the mode's tags first, and for overlays too", () => {
  const { dialog } = mount({ tags: [ImageTag.Table] });
  click(find("design.fromScratch"));
  expect(dialog().tab.get().images.options).toMatchObject({ kind: "Background", tagsPriority: [ImageTag.Table] });
  clickTab(1);
  expect(dialog().tab.get().images.options).toMatchObject({ kind: "Overlay", tagsPriority: [ImageTag.Table] });
});

it("starts a new search on every tab click and ends the one before; closing ends the last", async () => {
  const { dialog } = mount();
  click(find("design.fromScratch"));
  const styles = () => requests.filter(({ path }) => path === "/v1/metadata").map(({ signal }) => signal.aborted);
  await settle();
  const first = dialog().tab.get();
  clickTab(0);
  await settle();
  expect(dialog().tab.get()).not.toBe(first);
  expect(styles()).toEqual([true, false]);
  clickTab(1);
  await settle();
  expect(styles()).toEqual([true, true, false]);
  click(find("design.backgroundModalClose"));
  expect(styles()).toEqual([true, true, true]);
});

it("keeps an open dialog's search running when the step is left", async () => {
  mount();
  click(find("design.fromScratch"));
  await settle();
  dispose?.();
  dispose = undefined;
  expect(requests.map(({ signal }) => signal.aborted)).toEqual([false]);
});
