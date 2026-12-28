import { flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { createMutable } from "../../lib/mutable";
import { byText, click, get, mount, unmountAll } from "../overlay/testing";
import { PaginationWidget } from "./pagination-widget";

afterEach(unmountAll);

const box = (): HTMLInputElement => get("input", HTMLInputElement);
function type(text: string): void {
  box().value = text;
  box().dispatchEvent(new InputEvent("input", { bubbles: true }));
  box().dispatchEvent(new Event("change", { bubbles: true }));
  flush();
}

it("goes to the nearest page that exists, by its buttons and by its box", () => {
  const onChange = vi.fn();
  mount(() => <PaginationWidget total={3} page={2} onChange={onChange} />);
  expect(get('[data-component="PaginationWidget"]', HTMLElement).textContent.replace(/\s+/g, " ")).toBe("BackPage of3Next");
  click(byText("Next"));
  click(byText("Next"));
  for (const text of ["0", "", "1.5", "2", "4"]) type(text);
  expect(box().value).toBe("3");
  click(byText("Back"));
  expect(onChange.mock.calls.map(([{ value }]) => value)).toEqual(["3", "1", "2", "3", "2"]);
});

it("the box is as wide as its digits, and shows the new page over what was typed", () => {
  const page = createMutable(9);
  mount(() => <PaginationWidget total={200} page={page.signal()} />);
  expect([box().value, box().style.width]).toEqual(["9", "24px"]);
  page.set(100);
  flush();
  expect([box().value, box().style.width]).toEqual(["100", "56px"]);
  type("55");
  expect(box().style.width).toBe("40px");
  page.set(7);
  flush();
  expect(box().value).toBe("7");
});
