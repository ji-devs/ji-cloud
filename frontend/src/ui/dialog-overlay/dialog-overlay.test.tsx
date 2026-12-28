import { createSignal, flush } from "solid-js";
import { afterEach, expect, it, vi } from "vitest";
import { component, get, mount, mouseDown, unmountAll } from "../overlay/testing";
import { DialogOverlay } from "./dialog-overlay";

afterEach(unmountAll);

it("hides itself on a mousedown outside and opens again on a new value", () => {
  const [open, setOpen] = createSignal(true);
  const onClose = vi.fn();
  mount(() => <DialogOverlay open={open()} onClose={onClose}><b>x</b></DialogOverlay>);
  const isOpen = () => component("DialogOverlay").hasAttribute("data-open");
  expect(isOpen()).toBe(true);
  mouseDown(get("b", HTMLElement));
  expect(isOpen()).toBe(true);
  mouseDown(document.body);
  expect(isOpen()).toBe(false);
  mouseDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(1);
  setOpen(false);
  flush();
  setOpen(true);
  flush();
  expect(isOpen()).toBe(true);
});

it("without autoClose only reports", () => {
  const onClose = vi.fn();
  mount(() => <DialogOverlay open autoClose={false} onClose={onClose} />);
  mouseDown(document.body);
  mouseDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(2);
  expect(component("DialogOverlay").hasAttribute("data-open")).toBe(true);
});
