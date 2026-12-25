import { afterEach, expect, it } from "vitest";
import { noSelection } from "./no-selection";

// What a drag then selects is the browser's work, which jsdom has not.
afterEach(() => {
  document.body.innerHTML = "";
});

it("a press drops the page's selection and is itself let through; a selection from there does not start", () => {
  document.body.innerHTML = "<p>words</p><div><b></b></div>";
  const [words, surface, inner] = ["p", "div", "b"].map((name) => document.querySelector<HTMLElement>(name));
  if (words == null || surface == null || inner == null) throw new Error("no page");
  noSelection(surface);
  document.getSelection()?.selectAllChildren(words);
  const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  words.dispatchEvent(press);
  expect(document.getSelection()?.rangeCount).toBe(1);
  // A listener below that stops the event does not keep the selection.
  inner.addEventListener("mousedown", (event) => event.stopPropagation());
  inner.dispatchEvent(press);
  expect([document.getSelection()?.rangeCount, press.defaultPrevented]).toEqual([0, false]);
  const start = new Event("selectstart", { bubbles: true, cancelable: true });
  inner.dispatchEvent(start);
  expect([start.defaultPrevented, surface.style.getPropertyValue("user-select")]).toEqual([true, "none"]);
});
