import { render, type JSX } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { InputSelectOption } from "../input-select-option/input-select-option";
import { InputSelect } from "./input-select";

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

const NAMES = ["a", "b", "c"] as const;

function Sample(props: { multiple?: boolean; log: (line: string) => void }) {
  return (
    <InputSelect label="Pick" multiple={props.multiple} placeholder="none">
      {NAMES.map((name) => (
        <InputSelectOption host={{ id: name }} onSelected={(detail) => props.log(`${name}:${detail.selected}`)}>{name}</InputSelectOption>
      ))}
    </InputSelect>
  );
}
const isOpen = (): boolean => get('[data-component="InputSelect"]', HTMLElement).hasAttribute("data-open");
const click = (selector: string): void => {
  get(selector, HTMLElement).click();
  flush();
};
const key = (code: string): void => {
  get('[role="listbox"]', HTMLElement).dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
  flush();
};
const active = (): string[] => [...document.querySelectorAll('[role="option"][data-active]')].map((option) => option.parentElement?.id ?? "");

it("opens on the anchor; a single choice closes the list and deselects the previous one", () => {
  const log: string[] = [];
  mount(() => <Sample log={(line) => log.push(line)} />);
  click("label");
  expect(isOpen()).toBe(true);
  click("#a > span");
  expect(isOpen()).toBe(false);
  click("label");
  click("#b > span");
  expect(log).toEqual(["a:true", "a:false", "b:true"]);
  // A selected option of a single select is not deselected by hand.
  click("#b > span");
  expect(log).toHaveLength(3);
});

it("the list is as wide as the select was before it opened, not as the wider open one", () => {
  const width = vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function clientWidth(this: Element) {
    return this.hasAttribute("data-open") ? 208 : 200;
  });
  const list = (): string => get('[data-component="InputSelect"] [style*="width"]', HTMLElement).style.width;
  mount(() => <Sample log={() => undefined} />);
  click("label");
  expect([isOpen(), list()]).toEqual([true, "200px"]);
  click("label");
  click("label");
  expect([isOpen(), list()]).toEqual([true, "200px"]);
  width.mockRestore();
});

it("keeps a multiple select open and toggles its options", () => {
  const log: string[] = [];
  mount(() => <Sample multiple log={(line) => log.push(line)} />);
  click("label");
  click("#a > span");
  click("#b > span");
  click("#a > span");
  expect(isOpen()).toBe(true);
  expect(log).toEqual(["a:true", "b:true", "a:false"]);
});

it("moves with the arrows; after the first one Enter still toggles the list (PB-Q-_shared-chrome-61)", () => {
  const log: string[] = [];
  mount(() => <Sample log={(line) => log.push(line)} />);
  key("Enter");
  expect(isOpen()).toBe(true);
  key("ArrowDown");
  expect(active()).toEqual(["a"]);
  key("Enter");
  expect([isOpen(), log.length, active()]).toEqual([false, 0, []]);
  key("Space");
  key("ArrowDown");
  key("ArrowDown");
  expect(active()).toEqual(["b"]);
  key("ArrowDown");
  key("ArrowDown");
  expect(active()).toEqual(["c"]);
  key("ArrowUp");
  key("Enter");
  expect(log).toEqual(["b:true"]);
  key("Escape");
  expect(isOpen()).toBe(false);
});
