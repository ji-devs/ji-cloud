// Helpers of the unit tests of the overlay components: mounting, finding, and the browser parts jsdom lacks.
// Consumers: the tests beside ui/overlay*, the dialogs, ui/share-asset and ui/player-popup.
import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { vi } from "vitest";

const disposers: (() => void)[] = [];

export function mount(view: () => JSX.Element): { container: HTMLElement; dispose: () => void } {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const dispose = render(view, container);
  disposers.push(dispose);
  flush();
  return { container, dispose };
}

export function unmountAll(): void {
  for (const dispose of disposers.splice(0)) dispose();
  flush();
  document.body.innerHTML = "";
}

export function get<T extends Element>(selector: string, type: new () => T, root: ParentNode = document): T {
  const element = root.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`no ${selector}`);
  return element;
}

export function component(name: string): HTMLElement {
  return get(`[data-component="${name}"]`, HTMLElement);
}

export function hasComponent(name: string): boolean {
  return document.querySelector(`[data-component="${name}"]`) !== null;
}

export function click(element: HTMLElement): void {
  element.click();
  flush();
}

export function mouseDown(target: EventTarget): void {
  target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true }));
  flush();
}

/** The element whose own text is exactly `text`. */
export function byText(text: string): HTMLElement {
  for (const element of document.querySelectorAll<HTMLElement>("body *")) {
    if (element.childElementCount === 0 && element.textContent.trim() === text) return element;
  }
  throw new Error(`no element with the text ${text}`);
}

export function stubBrowser(): void {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  HTMLDialogElement.prototype.show = function show() {
    this.open = true;
  };
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
}
