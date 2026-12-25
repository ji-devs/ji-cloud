// The window as a drop zone: marked while a drag is over it, and closed to drops over its thumbnail.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { Drag } from "../../../../../../lib/drag";
import { EditSidebarModuleWindow } from "./edit-sidebar-module-window";
import styles from "./edit-sidebar-module-window.module.css";

let dispose = (): void => undefined;
let under: Element | null = null;
afterEach(() => {
  dispose();
  document.body.innerHTML = "";
  Reflect.deleteProperty(document, "elementFromPoint");
});

function open(state: "empty" | "thumbnail"): { root: HTMLElement; wrapper: Element; got: string[]; drag: Drag<null> } {
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => under });
  const root = document.body.appendChild(document.createElement("div"));
  const got: string[] = [];
  dispose = render(() => <EditSidebarModuleWindow state={state} onDrop={(data) => got.push(data)} thumbnail={<b data-slot="thumbnail" />} />, root);
  flush();
  const wrapper = root.querySelector("[data-state] > div");
  if (wrapper === null) throw new Error("no window");
  return { root, wrapper, got, drag: new Drag(0, 0, 0, 0, true, null) };
}

const marked = (wrapper: Element): boolean => {
  flush();
  return wrapper.classList.contains(styles["dragOver"] ?? "");
};

it("is marked while the pointer is on any part of it, and takes the drop", () => {
  const { wrapper, got, drag } = open("empty");
  under = wrapper.querySelector("p");
  drag.update(5, 5);
  expect(marked(wrapper)).toBe(true);
  under = document.body;
  drag.update(200, 200);
  expect(marked(wrapper)).toBe(false);
  under = wrapper;
  drag.update(5, 5);
  drag.triggerDropEvent(5, 5, "memory");
  expect(got).toEqual(["memory"]);
  expect(marked(wrapper)).toBe(false);
});

it("takes nothing over its thumbnail, but does beside it (PB-Q-asset-edit-10)", () => {
  const { root, wrapper, got, drag } = open("thumbnail");
  under = root.querySelector('[data-slot="thumbnail"]');
  drag.update(5, 5);
  expect(marked(wrapper)).toBe(false);
  drag.triggerDropEvent(5, 5, "memory");
  expect(got).toEqual([]);
  under = wrapper;
  drag.triggerDropEvent(5, 5, "memory");
  expect(got).toEqual(["memory"]);
});
