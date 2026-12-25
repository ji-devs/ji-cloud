import { render, type JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AnchoredOverlay } from "./anchored-overlay";
import { placeOverlay } from "./position";

vi.mock("./position", () => ({ placeOverlay: vi.fn() }));

const disconnect = vi.fn();
let dispose: (() => void) | undefined;
beforeEach(() => {
  vi.mocked(placeOverlay).mockClear();
  disconnect.mockClear();
  vi.stubGlobal("ResizeObserver", class { observe(): void {} disconnect(): void { disconnect(); } });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function mount(view: () => JSX.Element): void {
  const container = document.createElement("div");
  document.body.appendChild(container);
  dispose = render(view, container);
  flush();
}
const root = (): Element | null => document.querySelector('[data-component="AnchoredOverlay"]');
const isOpen = (): boolean => root()?.hasAttribute("data-open") ?? false;
const press = (target: Element | null): void => {
  target?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  flush();
};
/** How often one scroll of the document repositions the overlay. */
const repositionsPerScroll = (): number => {
  vi.mocked(placeOverlay).mockClear();
  document.dispatchEvent(new Event("scroll", { bubbles: true }));
  return vi.mocked(placeOverlay).mock.calls.length;
};

it("closes itself once on a mousedown outside, not on one inside", () => {
  const onClose = vi.fn();
  mount(() => <AnchoredOverlay open onClose={onClose} overlay={<i id="in" />} />);
  press(document.querySelector("#in"));
  expect([isOpen(), onClose.mock.calls.length]).toEqual([true, 0]);
  press(document.body);
  press(document.body);
  expect([isOpen(), onClose.mock.calls.length]).toEqual([false, 1]);
});

it("without autoClose reports each mousedown outside and leaves the closing to the caller", () => {
  const onClose = vi.fn();
  mount(() => <AnchoredOverlay open autoClose={false} onClose={onClose} />);
  press(document.body);
  press(document.body);
  expect([isOpen(), onClose.mock.calls.length]).toEqual([true, 2]);
});

it("follows the document's scroll while open", () => {
  const [open, setOpen] = createSignal(false);
  mount(() => <AnchoredOverlay open={open()} />);
  expect(repositionsPerScroll()).toBe(0);
  setOpen(true);
  flush();
  expect(repositionsPerScroll()).toBe(1);
  setOpen(false);
  flush();
  expect(repositionsPerScroll()).toBe(0);
});

it("with scrollClose false follows the scroll only when created open, until it closes (PB-Q-_shared-chrome-56)", () => {
  const [open, setOpen] = createSignal(true);
  mount(() => <AnchoredOverlay open={open()} scrollClose={false} />);
  expect(repositionsPerScroll()).toBe(1);
  setOpen(false);
  flush();
  setOpen(true);
  flush();
  expect(repositionsPerScroll()).toBe(0);
});

it("leaves no listener or observer behind", () => {
  const onClose = vi.fn();
  mount(() => <AnchoredOverlay open autoClose={false} onClose={onClose} />);
  dispose?.();
  dispose = undefined;
  press(document.body);
  expect(repositionsPerScroll()).toBe(0);
  expect(onClose).not.toHaveBeenCalled();
  expect(disconnect).toHaveBeenCalledTimes(1);
});
