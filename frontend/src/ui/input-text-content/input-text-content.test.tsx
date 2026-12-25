import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable, type Mutable } from "../../lib/mutable";
import { get, mount, mouseDown, unmountAll } from "../overlay/testing";
import { InputTextContent } from "./input-text-content";
import styles from "./input-text-content.module.css";

const log = vi.fn();
beforeEach(() => { vi.spyOn(console, "log").mockImplementation(log); });
afterEach(() => {
  unmountAll();
  log.mockClear();
  vi.restoreAllMocks();
});

const input = (): HTMLInputElement => get("input", HTMLInputElement);
const isOpen = (): boolean => input().classList.contains(styles["visible"] ?? "missing");
const fire = (target: Element, event: Event): void => {
  target.dispatchEvent(event);
  flush();
};
const press = (key: string): void => fire(input(), new KeyboardEvent("keyup", { key, bubbles: true }));
const text = (): HTMLElement => get(`.${styles["text"] ?? ""}`, HTMLElement);

function start(clickMode?: "single" | "double"): { events: unknown[]; editing: Mutable<boolean> } {
  const events: unknown[] = [];
  const editing = createMutable(false);
  mount(() => (
    <InputTextContent
      value="moon"
      clickMode={clickMode}
      editing={editing.signal()}
      onInput={({ value }) => events.push(["input", value])}
      onChange={({ value }) => events.push(["change", value])}
      onReset={() => events.push("reset")}
    />
  ));
  return { events, editing };
}

it("a double click opens it, Enter reports the text and closes it", () => {
  const { events } = start();
  fire(text(), new MouseEvent("click", { bubbles: true }));
  expect(isOpen()).toBe(false);
  fire(text(), new MouseEvent("dblclick", { bubbles: true }));
  expect([isOpen(), document.activeElement === input(), input().value]).toEqual([true, true, "moon"]);
  input().value = "star";
  fire(input(), new InputEvent("input", { bubbles: true }));
  press("Enter");
  expect(isOpen()).toBe(false);
  mouseDown(document.body);
  expect([events, log.mock.calls.length]).toEqual([[["input", "star"], ["change", "star"]], 0]);
});

it("Escape takes the text back; a press outside reports it also when unchanged", () => {
  const { events } = start("single");
  fire(text(), new MouseEvent("click", { bubbles: true }));
  input().value = "star";
  press("Escape");
  expect([isOpen(), input().value]).toEqual([false, "moon"]);
  fire(text(), new MouseEvent("click", { bubbles: true }));
  mouseDown(input());
  expect(isOpen()).toBe(true);
  mouseDown(document.body);
  expect([isOpen(), events, log.mock.calls]).toEqual([false, ["reset", ["change", "moon"]], [["dispatching?"]]]);
});

it("the caller's true opens it again each time", () => {
  const { editing } = start();
  editing.set(true);
  flush();
  expect(isOpen()).toBe(true);
  press("Escape");
  editing.set(true);
  flush();
  expect(isOpen()).toBe(true);
});
