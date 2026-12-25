import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ResizeInfo } from "../../lib/stage";
import { documentFonts } from "../../lib/themes";
import { ModulePageIframe, type ModulePageIframeProps } from "./module-page-iframe";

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
  vi.mocked(documentFonts).mockReturnValue({ ...vi.mocked(documentFonts).getMockImplementation()?.(), loadFonts, loadAllFonts });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("style");
  vi.clearAllMocks();
});

function mount(props: Partial<ModulePageIframeProps>): HTMLElement {
  dispose = render(() => <ModulePageIframe main={<p data-slot="main" />} overlay={<i data-slot="overlay" />} {...props} />, document.body);
  flush();
  const root = document.querySelector<HTMLElement>('[data-component="ModulePageIframe"]');
  if (root === null) throw new Error("no page");
  return root;
}

it("measures the stage on mount, writes it on :root and reports it; stops on unmount", () => {
  const infos: ResizeInfo[] = [];
  mount({ onModuleResize: (info) => infos.push(info) });
  expect(infos).toMatchObject([{ scale: 0.5, x: 10, y: 20, width: 960, height: 540 }]);
  expect(document.documentElement.style.getPropertyValue("--content-width")).toBe("960px");
  dispose?.();
  dispose = undefined;
  expect(disconnect).toHaveBeenCalledTimes(1);
});

it("legacy uses the 4:3 stage", () => {
  const infos: ResizeInfo[] = [];
  const root = mount({ legacy: true, onModuleResize: (info) => infos.push(info) });
  expect(infos).toMatchObject([{ width: 720, height: 540 }]);
  expect(root.hasAttribute("data-legacy")).toBe(true);
});

it("hides the stage, not the overlay, until the fonts are loaded", async () => {
  const root = mount({});
  const main = root.querySelector("main");
  const overlay = root.querySelector('[data-slot="overlay"]')?.parentElement;
  expect(main?.className).toContain("hidden");
  expect(overlay?.className).not.toContain("hidden");
  expect(loadAllFonts).toHaveBeenCalledTimes(1);
  fontsLoaded();
  await Promise.resolve();
  await Promise.resolve();
  flush();
  expect(main?.className).not.toContain("hidden");
});

it("loads only the given fonts", () => {
  mount({ fontFamilies: ["Shesek"] });
  expect(loadFonts).toHaveBeenCalledWith(["Shesek"]);
  expect(loadAllFonts).not.toHaveBeenCalled();
});
