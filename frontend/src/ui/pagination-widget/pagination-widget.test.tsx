import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { byText, click, get, mount, unmountAll } from "../overlay/testing";
import { PaginationWidget } from "./pagination-widget";

const log = vi.fn();
beforeEach(() => {
  log.mockClear();
  vi.spyOn(console, "log").mockImplementation(log);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
});

const box = (): HTMLInputElement => get("input", HTMLInputElement);
function type(text: string): void {
  box().value = text;
  box().dispatchEvent(new InputEvent("input", { bubbles: true }));
  box().dispatchEvent(new Event("change", { bubbles: true }));
  flush();
}

it("goes only to pages that exist, by its buttons and by its box", () => {
  const onChange = vi.fn();
  mount(() => <PaginationWidget total={3} page={2} onChange={onChange} />);
  expect(get('[data-component="PaginationWidget"]', HTMLElement).textContent.replace(/\s+/g, " ")).toBe("BackPage of3Next");
  click(byText("Next"));
  click(byText("Next"));
  for (const text of ["0", "4", "", "1.5", "1"]) type(text);
  click(byText("Back"));
  expect(onChange.mock.calls.map(([{ value }]) => value)).toEqual(["3", "1.5", "1"]);
});

it("the box is as wide as its digits, and keeps what was typed when the page changes", () => {
  const page = createMutable(9);
  mount(() => <PaginationWidget total={200} page={page.signal()} />);
  expect([box().value, box().style.width]).toEqual(["9", "24px"]);
  page.set(100);
  flush();
  expect(log.mock.calls).toEqual([[9, true], [9, true], [100, true]]);
  // Sized before the new text is in it.
  expect([box().value, box().style.width]).toEqual(["100", "24px"]);
  type("55");
  expect(box().style.width).toBe("40px");
  page.set(7);
  flush();
  expect([box().value, box().defaultValue]).toEqual(["55", "7"]);
});
