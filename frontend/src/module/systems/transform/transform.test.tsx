import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_RESIZE_INFO, setResizeInfo } from "../../../lib/stage";
import { click, component, get, hasComponent, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { OverlayContainer } from "../../../ui/overlay-container/overlay-container";
import { at, setStage } from "../stickers/testing";
import { createTransformState, type ResizeLevel } from "./state";
import { Transform } from "./transform";

const onActionFinished = vi.fn();
const onDoubleClick = vi.fn();
const onBlur = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  stubBrowser();
  document.elementFromPoint = () => null;
  setStage(0.5);
});
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  setResizeInfo(EMPTY_RESIZE_INFO);
});

function show(resizeLevel: ResizeLevel = "full", menu?: () => Element) {
  const state = createTransformState(at(0, 0), [200, 100], true, { onActionFinished, onDoubleClick, onBlur });
  const { dispose } = mount(() => (
    <>
      <Transform state={state} resizeLevel={resizeLevel} menu={menu} />
      <OverlayContainer />
    </>
  ));
  return { state, dispose };
}
const pointer = (target: EventTarget, type: string, x: number, y: number, isPrimary = true): void => {
  const event = new MouseEvent(type, { bubbles: true, composed: true, clientX: x, clientY: y });
  Object.defineProperty(event, "isPrimary", { value: isPrimary });
  target.dispatchEvent(event);
  flush();
};
const press = (type: "keydown" | "keyup", key: string, init: KeyboardEventInit = {}): void => {
  window.dispatchEvent(new KeyboardEvent(type, { key, ...init }));
  flush();
};
const test = (id: string) => get(`[data-testid="${id}"]`, Element);
const dots = () => [...document.querySelectorAll('[data-testid="transform.dot"]')].map((dot) => dot.getAttribute("data-pos"));

it("stands where the thing is, without its scale", () => {
  const { state } = show();
  const { style } = component("TransformBox");
  expect([style.left, style.top, style.width, style.height]).toEqual(["430px", "245px", "100px", "50px"]);
  state.transform.set(at(0.1, 0));
  setStage(1);
  flush();
  expect([style.left, style.width]).toEqual(["1052px", "200px"]);
});

it("draws the side lines as long as the box is wide", () => {
  show();
  const lines = [...component("TransformBox").querySelectorAll("line:not([data-testid])")];
  expect(lines.map((line) => [line.getAttribute("x2"), line.getAttribute("y2")])).toEqual([
    ["100px", "1.5px"],
    ["100px", "1.5px"],
    ["1.5px", "100px"],
    ["1.5px", "100px"],
  ]);
});

it("ends a drag wherever the pointer is, and ignores a second finger", () => {
  const { state } = show();
  pointer(test("transform.rect"), "pointerdown", 100, 100);
  expect(component("TransformBox").dataset["istransforming"]).toBe("");
  pointer(window, "pointermove", 110, 100, false);
  pointer(window, "pointermove", 110, 100);
  pointer(window, "pointermove", 110, 100);
  expect(state.transform.get().translation[0]).toBeCloseTo(20 / 960, 10);
  pointer(window, "pointerup", 110, 100, false);
  expect(onActionFinished).not.toHaveBeenCalled();
  pointer(document.body, "pointerup", 110, 100);
  expect(onActionFinished).toHaveBeenCalledExactlyOnceWith(state.transform.get());
  expect(component("TransformBox").dataset["istransforming"]).toBeUndefined();
});

it("selects no text of the page", () => {
  show();
  for (const id of ["transform.rect", "transform.dot", "transform.rotate"]) {
    const start = new Event("selectstart", { bubbles: true, cancelable: true });
    test(id).dispatchEvent(start);
    expect(start.defaultPrevented).toBe(true);
  }
});

it("frees the sides of a corner drag while Alt is down when it starts", () => {
  const { state } = show();
  const corner = get('[data-pos="br"]', Element);
  const drag = (): void => {
    pointer(corner, "pointerdown", 530, 295);
    pointer(window, "pointermove", 534, 295);
    pointer(window, "pointermove", 626, 295);
    pointer(window, "pointerup", 626, 295);
  };
  drag();
  const [x, y] = state.transform.get().scale;
  expect(x).toBeCloseTo(y, 10);
  press("keydown", "Alt", { altKey: true });
  drag();
  expect(state.transform.get().scale[0]).toBeCloseTo(3, 6);
  expect(state.transform.get().scale[1]).toBeCloseTo(1, 6);
  // The keyup of Alt has no flag any more, so it still counts as held; a key released while it is held clears it.
  press("keyup", "Alt");
  expect(state.live.altPressed).toBe(true);
  press("keyup", "a", { altKey: true });
  expect(state.live.altPressed).toBe(false);
});

it("has eight handles, four or none", () => {
  show("full");
  expect(dots()).toEqual(["tl", "t", "tr", "l", "r", "bl", "b", "br"]);
  unmountAll();
  show("keep-aspect-ratio");
  expect(dots()).toEqual(["tl", "tr", "bl", "br"]);
  unmountAll();
  show("none");
  expect(dots()).toEqual([]);
  expect(test("transform.rotate")).toBeDefined();
});

it("reports a double click and nudges by keyboard", () => {
  const { state, dispose } = show();
  test("transform.rect").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
  expect(onDoubleClick).toHaveBeenCalledTimes(1);
  press("keydown", "ArrowRight");
  expect(onActionFinished).not.toHaveBeenCalled();
  press("keyup", "ArrowRight");
  expect(onActionFinished).toHaveBeenCalledTimes(1);
  dispose();
  flush();
  const before = state.transform.get();
  press("keydown", "ArrowRight");
  expect(state.transform.get()).toBe(before);
});

it("leaves the arrows that are typed in a field to it", () => {
  const { state } = show();
  const before = state.transform.get();
  const field = document.body.appendChild(document.createElement("input"));
  for (const type of ["keydown", "keyup"]) field.dispatchEvent(new KeyboardEvent(type, { key: "ArrowRight", bubbles: true }));
  expect(state.transform.get()).toBe(before);
  expect(onActionFinished).not.toHaveBeenCalled();
});

it("shows the menu button a second after the start and after each drag began, above the highest dot", () => {
  const rects: Record<string, [number, number]> = { tl: [0, 50], t: [10, 20], tr: [20, 20] };
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function rect(this: Element) {
    const [x, y] = rects[this.querySelector("[data-pos]")?.getAttribute("data-pos") ?? ""] ?? [0, 90];
    return new DOMRect(x, y, 14, 14);
  });
  show("full", () => document.createElement("i"));
  const isShown = (): boolean => document.querySelector('[data-testid="transform.menuButton"]') !== null;
  expect(isShown()).toBe(false);
  vi.advanceTimersByTime(999);
  flush();
  expect(isShown()).toBe(false);
  vi.advanceTimersByTime(1);
  flush();
  const place = () => test("transform.menuButton").parentElement?.style.left;
  // tr and t are equally high; tr is further right: 100 + 5.5 - 16 + 7.
  expect(place()).toBe("calc(96.5px)");
  pointer(test("transform.rect"), "pointerdown", 100, 100);
  expect(isShown()).toBe(false);
  vi.advanceTimersByTime(400);
  pointer(window, "pointerup", 100, 100);
  vi.advanceTimersByTime(599);
  flush();
  expect(isShown()).toBe(false);
  rects["tl"] = [0, 1];
  vi.advanceTimersByTime(1);
  flush();
  expect(place()).toBe("calc(-27px)");
  vi.restoreAllMocks();
});

it("has no menu button without a menu", () => {
  show();
  vi.advanceTimersByTime(1000);
  flush();
  expect(document.querySelector('[data-testid="transform.menuButton"]')).toBeNull();
});

it("opens the menu in the overlay, makes it again at each click, and closes it from outside", () => {
  const menu = vi.fn(() => document.createElement("button"));
  const { state } = show("full", menu);
  vi.advanceTimersByTime(1000);
  flush();
  click(get('[data-testid="transform.menuButton"]', HTMLElement));
  expect(hasComponent("MenuContainer")).toBe(true);
  expect(component("MenuContainer").contains(menu.mock.results[0]?.value ?? null)).toBe(true);
  click(get('[data-testid="transform.menuButton"]', HTMLElement));
  expect(menu).toHaveBeenCalledTimes(2);
  expect(state.live.overlayDragElement).toBe(component("OverlayDrag"));
  // Beside the 32 px button: the menu's corner is on the right corner of a 1 px target there.
  state.menuPos.set([100, 40]);
  flush();
  expect([component("OverlayContent").style.left, component("OverlayContent").style.top]).toEqual(["133px", "40px"]);
  state.menuPos.set(null);
  flush();
  expect(hasComponent("MenuContainer")).toBe(false);
  expect(state.live.overlayDragElement).toBeNull();
});

it("reports a blur at once when the focus leaves the menu", () => {
  const { state } = show("full", () => document.createElement("button"));
  vi.advanceTimersByTime(0);
  state.menuPos.set([1, 2]);
  flush();
  const inside = get('[data-component="MenuContainer"] button', HTMLButtonElement);
  inside.focus();
  // The box lost the focus to its own menu, which is no blur.
  vi.advanceTimersByTime(0);
  expect(onBlur).not.toHaveBeenCalled();
  inside.blur();
  expect(onBlur).toHaveBeenCalledTimes(1);
});

it("takes the focus, and reports a blur a moment after it is gone", () => {
  show();
  const other = document.body.appendChild(document.createElement("input"));
  vi.advanceTimersByTime(0);
  expect(document.activeElement).toBe(component("TransformBox"));
  other.focus();
  expect(onBlur).not.toHaveBeenCalled();
  vi.advanceTimersByTime(0);
  expect(onBlur).toHaveBeenCalledTimes(1);
});
