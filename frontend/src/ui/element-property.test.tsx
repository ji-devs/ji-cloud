import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, expect, it } from "vitest";
import { elementProperty } from "./element-property";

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

function Toggle(props: { open?: boolean; onRead: (read: () => boolean) => void }) {
  const open = elementProperty(() => props.open ?? false);
  props.onRead(() => open.get());
  return <button type="button" onClick={() => open.setNeq(!open.get())}>{open.signal() ? "open" : "closed"}</button>;
}

it("keeps the component's own write until the caller's value changes", () => {
  const [open, setOpen] = createSignal(false);
  let read = (): boolean => false;
  mount(() => <Toggle open={open()} onRead={(value) => { read = value; }} />);
  const button = get("button", HTMLButtonElement);
  button.click();
  expect(read()).toBe(true);
  flush();
  expect(button.textContent).toBe("open");
  setOpen(true);
  flush();
  expect(button.textContent).toBe("open");
  setOpen(false);
  flush();
  expect(button.textContent).toBe("closed");
});
