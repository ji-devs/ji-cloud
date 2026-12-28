import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OverlayContainer } from "../overlay-container/overlay-container";
import { component, mount, mouseDown, stubBrowser, unmountAll } from "../overlay/testing";
import { OverlayDrag } from "../overlay-drag/overlay-drag";
import { OverlayContent } from "./overlay-content";
import type { AnchorChange, MoveStrategy } from "./position";

let frames: FrameRequestCallback[] = [];
beforeEach(() => {
  stubBrowser();
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

function nextFrame(): void {
  for (const frame of frames.splice(0)) frame(0);
  flush();
}

function targetAt(position: { x: number }): HTMLElement {
  const target = document.createElement("i");
  target.getBoundingClientRect = () => new DOMRect(position.x, 20, 10, 10);
  return target;
}

it("closes on every mousedown outside, also on the target, and not inside", () => {
  const onClose = vi.fn();
  const { dispose } = mount(() => <OverlayContent target={new DOMRect(1, 2, 3, 4)} onClose={onClose}><b>x</b></OverlayContent>);
  mouseDown(component("OverlayContent").children[0] ?? document);
  expect(onClose).not.toHaveBeenCalled();
  mouseDown(document.body);
  mouseDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(2);
  dispose();
  mouseDown(document.body);
  expect(onClose).toHaveBeenCalledTimes(2);
});

it.each<[MoveStrategy | undefined, string, number]>([
  [undefined, "60px", 0],
  ["track", "60px", 0],
  ["dispatchClose", "20px", 1],
  ["destroy", "20px", 0],
  ["", "20px", 0],
])("strategy %s: after the target moved, left is %s", (strategy, left, closes) => {
  const position = { x: 10 };
  const onClose = vi.fn();
  mount(() => <OverlayContent target={targetAt(position)} strategy={strategy} onClose={onClose} />);
  const { style } = component("OverlayContent");
  expect(style).toMatchObject({ left: "20px", top: "20px" });
  nextFrame();
  position.x = 50;
  nextFrame();
  expect(style.left).toBe(left);
  expect(onClose).toHaveBeenCalledTimes(closes);
});

it("reports the anchors once per change", () => {
  const position = { x: 10 };
  const changes: AnchorChange[] = [];
  mount(() => <OverlayContent target={targetAt(position)} container={new DOMRect(0, 0, 100, 100)} onAnchorChanged={(change) => changes.push(change)} />);
  window.dispatchEvent(new Event("resize"));
  expect(changes).toEqual([{ contentAnchor: "oppositeH", targetAnchor: "tr" }]);
  position.x = 95;
  window.dispatchEvent(new Event("resize"));
  expect(changes.at(-1)).toEqual({ contentAnchor: "tr", targetAnchor: "tl" });
});

it("a tooltip is first placed as an empty box, and with its own size once the browser has measured it", () => {
  const wide = (element: HTMLElement): void => void (element.getBoundingClientRect = () => new DOMRect(0, 0, 60, 10));
  const changes: AnchorChange[] = [];
  const show = (emptyAtFirst: boolean) =>
    mount(() => <OverlayContent target={new DOMRect(50, 20, 10, 10)} container={new DOMRect(0, 0, 100, 100)} emptyAtFirst={emptyAtFirst} onAnchorChanged={(change) => changes.push(change)} host={{ ref: wide }} />);
  const { dispose } = show(true);
  expect(component("OverlayContent").style.left).toBe("60px");
  expect(changes).toEqual([{ contentAnchor: "oppositeH", targetAnchor: "tr" }]);
  window.dispatchEvent(new Event("resize"));
  const measured = component("OverlayContent").style.left;
  expect(measured).not.toBe("60px");
  dispose();
  show(false);
  expect(component("OverlayContent").style.left).toBe(measured);
});

it("mainOrWindow stays inside the stage of a module player, else inside the window, also on a plain module page", () => {
  const changes: AnchorChange[] = [];
  const show = () => mount(() => <OverlayContent target={new DOMRect(95, 20, 10, 10)} container="mainOrWindow" onAnchorChanged={(change) => changes.push(change)} />);
  show();
  expect(changes).toEqual([{ contentAnchor: "oppositeH", targetAnchor: "tr" }]);
  const small = (element: HTMLElement): void => void (element.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100));
  mount(() => <span data-component="ModulePageGridPlain"><main ref={small} /></span>);
  show();
  expect(changes.at(-1)).toEqual({ contentAnchor: "oppositeH", targetAnchor: "tr" });
  mount(() => <span data-component="ModulePageIframe"><div data-testid="player.stage" ref={small} /></span>);
  show();
  expect(changes.at(-1)).toEqual({ contentAnchor: "tr", targetAnchor: "tl" });
});

it.each([
  ["an overlay container at the stage's corner", "OverlayContainer", { left: "-80px", top: "-280px" }],
  ["any other positioned element", "Positioned", { left: "20px", top: "20px" }],
])("counts from %s", (_what, parentName, expected) => {
  // jsdom has no layout: the offset parent is the one named.
  const offsetParent = vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
    return this.closest(`[data-component="${parentName}"]`);
  });
  const place = (element: HTMLElement): void => void (element.getBoundingClientRect = () => new DOMRect(100, 300, 0, 0));
  mount(() => (
    <OverlayContainer host={{ ref: place }}>
      <span data-component="Positioned" ref={place}>
        <OverlayContent target={targetAt({ x: 10 })} />
      </span>
    </OverlayContainer>
  ));
  expect(component("OverlayContent").style).toMatchObject(expected);
  offsetParent.mockRestore();
});

it("a dragged box with keepInside is placed by the size of its content", () => {
  const wide = (element: HTMLElement): void => void (element.getBoundingClientRect = () => new DOMRect(0, 0, 60, 10));
  const show = (keepInside: boolean) =>
    mount(() => (
      <OverlayDrag target={new DOMRect(50, 20, 10, 10)} container={new DOMRect(0, 0, 100, 100)} keepInside={keepInside}>
        <b ref={wide} />
      </OverlayDrag>
    ));
  const { dispose } = show(false);
  expect(component("OverlayContent").style.left).toBe("60px");
  dispose();
  show(true);
  expect(component("OverlayContent").style.left).toBe("40px");
});
