import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ButtonRect } from "../button-rect/button-rect";
import { MenuLine } from "../menu-line/menu-line";
import { MenuKebab, type MenuKebabHandle } from "./menu-kebab";

beforeEach(() => { vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void {} }); });

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(view: () => JSX.Element): HTMLElement {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(view, container);
  flush();
  return container;
}
function get<T extends Element>(selector: string, type: new () => T): T {
  const element = document.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`no ${selector}`);
  return element;
}

const isOpen = (): boolean => get('[data-component="AnchoredOverlay"]', HTMLElement).hasAttribute("data-open");
const press = (selector: string): void => {
  const target = get(selector, HTMLElement);
  target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  flush();
  target.click();
  flush();
};

it("opens on its button, stays open on a line and closes outside", () => {
  const onOpen = vi.fn();
  const onClose = vi.fn();
  mount(() => <><MenuKebab testId="kebab" onOpen={onOpen} onClose={onClose}><MenuLine icon="edit" /></MenuKebab><ButtonRect testId="other" /></>);
  press('[data-testid="kebab"]');
  expect([isOpen(), onOpen.mock.calls.length]).toEqual([true, 1]);
  press('[data-component="MenuLine"]');
  expect([isOpen(), onClose.mock.calls.length]).toEqual([true, 0]);
  press('[data-testid="other"]');
  expect([isOpen(), onClose.mock.calls.length]).toEqual([false, 1]);
});

it("closes when its button is pressed while open", () => {
  const events: string[] = [];
  mount(() => <MenuKebab testId="kebab" onOpen={() => events.push("open")} onClose={() => events.push("close")} />);
  press('[data-testid="kebab"]');
  press('[data-testid="kebab"]');
  expect(events).toEqual(["open", "close"]);
  expect(isOpen()).toBe(false);
  press('[data-testid="kebab"]');
  expect(isOpen()).toBe(true);
});

it("closes with Escape wherever the focus is, and takes the key only while it is open", () => {
  const onClose = vi.fn();
  const behind = vi.fn();
  window.addEventListener("keydown", behind);
  mount(() => <MenuKebab testId="kebab" onClose={onClose} />);
  const escape = (): void => {
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    flush();
  };
  press('[data-testid="kebab"]');
  escape();
  expect([isOpen(), onClose.mock.calls.length, behind.mock.calls.length]).toEqual([false, 1, 0]);
  escape();
  expect([onClose.mock.calls.length, behind.mock.calls.length]).toEqual([1, 1]);
  window.removeEventListener("keydown", behind);
});

it("does not close for a line in its custom container", () => {
  const outside = document.createElement("div");
  const onClose = vi.fn();
  mount(() => <MenuKebab testId="kebab" customContainer={outside} onClose={onClose} />);
  document.body.appendChild(outside);
  outside.innerHTML = '<span data-component="MenuLine" id="line"></span><span id="rest"></span>';
  press('[data-testid="kebab"]');
  press("#line");
  expect(onClose).not.toHaveBeenCalled();
  press("#rest");
  expect(onClose).toHaveBeenCalledTimes(1);
});

it("closes through its handle without an event", () => {
  let api: MenuKebabHandle | undefined;
  const onClose = vi.fn();
  mount(() => <MenuKebab testId="kebab" onClose={onClose} handle={(value) => { api = value; }} />);
  press('[data-testid="kebab"]');
  api?.setVisible(false);
  flush();
  expect(isOpen()).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
});
