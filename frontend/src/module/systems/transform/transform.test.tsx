import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { rotateZ } from "../../../lib/math/transform";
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

it("draws the side lines as long as the box is high", () => {
  show();
  const lines = [...component("TransformBox").querySelectorAll("line:not([data-testid])")];
  expect(lines.map((line) => [line.getAttribute("x2"), line.getAttribute("y2")])).toEqual([
    ["100px", "1.5px"],
    ["100px", "1.5px"],
    ["1.5px", "50px"],
    ["1.5px", "50px"],
  ]);
});

it("ends a drag wherever the pointer is, and ignores a second finger", () => {
  const { state } = show();
  pointer(test("transform.rect"), "pointerdown", 100, 100);
  expect(component("TransformBox").dataset["istransforming"]).toBe("");
  pointer(window, "pointermove", 110, 100, false);
  pointer(window, "pointermove", 110, 100);
  expect(state.transform.get().translation[0]).toBeCloseTo(10 / 960, 10);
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
    pointer(window, "pointermove", 630, 295);
    pointer(window, "pointerup", 630, 295);
  };
  drag();
  const [x, y] = state.transform.get().scale;
  expect(x).toBeCloseTo(y, 10);
  press("keydown", "Alt", { altKey: true });
  drag();
  expect(state.transform.get().scale[0]).toBeCloseTo(3, 6);
  expect(state.transform.get().scale[1]).toBeCloseTo(1, 6);
  press("keyup", "a", { altKey: true });
  expect(state.live.altPressed).toBe(true);
  press("keyup", "Alt");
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

it.each(["full", "none"] as const)("has the menu button above the highest corner on the screen, however the box is turned; dots: %s", (level) => {
  const { state } = show(level, () => document.createElement("i"));
  // The middle of the button, in the 100 x 50 box before it is turned.
  const place = (): readonly number[] => {
    const style = test("transform.menuButton").parentElement?.style;
    return [style?.left, style?.top].map((value) => Math.round(parseFloat(value ?? "") + 16));
  };
  // Both corners on top are equally high; the right one counts.
  expect(place()).toEqual([113, -36]);
  const turns = [
    [90, [-36, -11]],
    [180, [-11, 88]],
    [-90, [138, 63]],
  ] as const;
  for (const [degrees, expected] of turns) {
    state.transform.set(rotateZ(at(0, 0), (degrees * Math.PI) / 180));
    flush();
    expect(place(), String(degrees)).toEqual(expected);
  }
});

it("has no menu button during a drag", () => {
  show("full", () => document.createElement("i"));
  const isShown = (): boolean => document.querySelector('[data-testid="transform.menuButton"]') !== null;
  expect(isShown()).toBe(true);
  pointer(test("transform.rect"), "pointerdown", 100, 100);
  expect(isShown()).toBe(false);
  pointer(window, "pointerup", 100, 100);
  expect(isShown()).toBe(true);
});

it("has no menu button without a menu", () => {
  show();
  expect(document.querySelector('[data-testid="transform.menuButton"]')).toBeNull();
});

it("opens the menu in the overlay, makes it again at each click, and closes it from outside", () => {
  const menu = vi.fn(() => document.createElement("button"));
  const { state } = show("full", menu);
  click(get('[data-testid="transform.menuButton"]', HTMLElement));
  expect(hasComponent("MenuContainer")).toBe(true);
  expect(component("MenuContainer").contains(menu.mock.results[0]?.value ?? null)).toBe(true);
  click(get('[data-testid="transform.menuButton"]', HTMLElement));
  expect(menu).toHaveBeenCalledTimes(2);
  expect(state.live.overlayDragElement).toBe(component("OverlayDrag"));
  // Beside the 32 px button.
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

it("leaves the focus in a field that is being typed in", () => {
  const field = document.body.appendChild(document.createElement("textarea"));
  field.focus();
  show();
  vi.advanceTimersByTime(0);
  expect(document.activeElement).toBe(field);
});

it("keeps the menu button at the canvas's right edge and inside it, also after a slight turn", () => {
  const state = createTransformState(at(0, 0), [200, 100], true, {});
  mount(() => <Transform state={state} resizeLevel="none" menu={() => document.createElement("i")} drawnSize={[100, 50]} />);
  const left = (): number => parseFloat(test("transform.menuButton").parentElement?.style.left ?? "") + 16;
  const isInside = (): void => {
    expect(left()).toBeGreaterThan(50);
    expect(left()).toBeLessThan(100);
  };
  isInside();
  state.transform.set(rotateZ(at(0, 0), (5 * Math.PI) / 180));
  flush();
  isInside();
});
