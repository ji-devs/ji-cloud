import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { click, component, get, hasComponent, mount, mouseDown, stubBrowser, unmountAll } from "../overlay/testing";
import { OverlayTooltipInfo } from "./overlay-tooltip-info";

beforeEach(() => {
  stubBrowser();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});
afterEach(() => {
  unmountAll();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const target = new DOMRect(0, 0, 10, 10);

it("closes on a mousedown outside the bubble but stays shown", () => {
  const onClose = vi.fn();
  mount(() => <OverlayTooltipInfo target={target} title="t" body="b" onClose={onClose} />);
  mouseDown(component("TooltipContainer"));
  expect(onClose).not.toHaveBeenCalled();
  mouseDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(hasComponent("TooltipContainer")).toBe(true);
});

it("hides itself on the X, and keeps reporting mousedowns", () => {
  const onClose = vi.fn();
  mount(() => <OverlayTooltipInfo target={target} closeable onClose={onClose} />);
  click(get("button", HTMLButtonElement));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(hasComponent("TooltipContainer")).toBe(false);
  mouseDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(2);
});

it("lets the browser pick the direction of the body text only", () => {
  mount(() => <OverlayTooltipInfo target={target} title="t" body="b" />);
  expect([...document.querySelectorAll("[dir]")].map((element) => element.textContent)).toEqual(["b"]);
});
