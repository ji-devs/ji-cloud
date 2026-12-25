import { createRoot } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { addWindowListener, onCapture, onWindow, onWindowCapture } from "./listen";

afterEach(() => {
  document.body.innerHTML = "";
});

function tree(): { outer: HTMLElement; inner: HTMLElement } {
  document.body.innerHTML = "<div><button></button></div>";
  const outer = document.querySelector("div");
  const inner = document.querySelector("button");
  if (outer === null || inner === null) throw new Error("no tree");
  return { outer, inner };
}

it("runs outer before inner, before bubble listeners, and an inner stop does not reach it", () => {
  const { outer, inner } = tree();
  const order: string[] = [];
  inner.addEventListener("click", (event) => (order.push("bubble"), event.stopPropagation()));
  onCapture("click", () => order.push("inner"))(inner);
  onCapture("click", () => order.push("outer"))(outer);
  inner.click();
  expect(order).toEqual(["outer", "inner", "bubble"]);
});

it("is passive unless asked", () => {
  const { inner } = tree();
  onCapture("click", (event) => event.preventDefault())(inner);
  const first = new MouseEvent("click", { cancelable: true });
  inner.dispatchEvent(first);
  expect(first.defaultPrevented).toBe(false);
  onCapture("click", (event) => event.preventDefault(), { passive: false })(inner);
  const second = new MouseEvent("click", { cancelable: true });
  inner.dispatchEvent(second);
  expect(second.defaultPrevented).toBe(true);
});

it("receives non-bubbling events of light descendants, but no non-composed event from a component's inside", () => {
  const { outer, inner } = tree();
  const seen = vi.fn();
  onCapture("focus", seen)(outer);
  onCapture("change", seen)(outer);
  inner.dispatchEvent(new FocusEvent("focus"));
  inner.dispatchEvent(new Event("change", { bubbles: true }));
  expect(seen).toHaveBeenCalledTimes(2);
  inner.setAttribute("data-shadow", "");
  inner.dispatchEvent(new Event("change", { bubbles: true }));
  expect(seen).toHaveBeenCalledTimes(2);
  // The component's own listener on that element still gets it, and focus is composed.
  onCapture("change", seen)(inner);
  inner.dispatchEvent(new Event("change", { bubbles: true }));
  inner.dispatchEvent(new FocusEvent("focus"));
  expect(seen).toHaveBeenCalledTimes(4);
});

it("window listeners: capture before elements, bubble after them and stoppable; both end with their owner", () => {
  const { inner } = tree();
  const order: string[] = [];
  const dispose = createRoot((end) => {
    onWindowCapture("click", () => order.push("capture"));
    onWindow("click", () => order.push("bubble"));
    return end;
  });
  inner.addEventListener("click", (event) => {
    order.push("button");
    if (order.length > 3) event.stopPropagation();
  });
  inner.click();
  inner.click();
  expect(order).toEqual(["capture", "button", "bubble", "capture", "button"]);
  dispose();
  const remove = addWindowListener("click", () => order.push("added"), {});
  remove();
  inner.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(order).toHaveLength(6);
});
