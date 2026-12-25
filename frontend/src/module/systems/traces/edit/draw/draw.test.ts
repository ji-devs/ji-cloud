// Pins what a freehand drawing gives, when it is cancelled, and its reshapes.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Trace } from "../../../../../contract/index";
import { computeResizeInfo, EMPTY_RESIZE_INFO, setResizeInfo, STAGE_EDIT, type ResizeInfo } from "../../../../../lib/stage";
import { DESKTOP, STAGES, stubElementFromPoint, trace, transformAt } from "../../testing";
import { cancelDrawing, endDrawing, finishDrawing, moveDrawing, shapeEllipse, shapeFree, shapeRect, startDrawing } from "./actions";
import { getMenuTarget } from "./menu/state";
import { createDrawState, type DrawState } from "./state";

type Points = readonly (readonly [number, number])[];

beforeEach(() => {
  stubElementFromPoint();
  setResizeInfo(DESKTOP);
});
afterEach(() => setResizeInfo(EMPTY_RESIZE_INFO));

/** Draws through the points, given as fractions of the stage. */
function draw(points: Points, info: ResizeInfo = DESKTOP): { state: DrawState; onFinished: ReturnType<typeof vi.fn> } {
  const onFinished = vi.fn<(trace: Trace | null) => void>();
  const state = createDrawState(null, "Regular", onFinished);
  points.forEach(([x, y], index) => {
    const at = [Math.round(info.x + x * info.width), Math.round(info.y + y * info.height)] as const;
    if (index === 0) startDrawing(state, ...at);
    else moveDrawing(state, ...at);
  });
  endDrawing(state);
  return { state, onFinished };
}
const rounded = (value: unknown): unknown => JSON.parse(JSON.stringify(value, (_key, item) => (typeof item === "number" ? Math.round(item * 100) / 100 : item)));

const LINE: Points = [[0.2, 0.2], [0.3, 0.25], [0.35, 0.4]];
const TRIANGLE: Points = [[0.2, 0.2], [0.21, 0.2], [0.5, 0.2], [0.5, 0.6]];

it.each(STAGES)("keeps a drawing relative to its box on a %s", (_name, info) => {
  setResizeInfo(info);
  const { state, onFinished } = draw(LINE, info);
  expect(state.displayTrace.get()).toBe(true);
  expect(state.menu.get()).not.toBeNull();
  finishDrawing(state);
  const saved = onFinished.mock.lastCall?.[0];
  expect(rounded(saved.shape)).toEqual({ Path: [[0, 0], [0.1, 0.05], [0.15, 0.2]] });
  expect(rounded(saved.transform.translation)).toEqual([0.2, 0.2, 0]);
  expect(saved).toMatchObject({ kind: "Regular", audio: null, text: null });
});

it("cancels a drawing narrower or lower than 0.02 of the stage", () => {
  const cancelled = (width: number, height: number): boolean => {
    const { onFinished } = draw([[0.2, 0.2], [0.2 + width, 0.2], [0.2 + width, 0.2 + height]]);
    return onFinished.mock.calls.length === 1 && onFinished.mock.lastCall?.[0] === null;
  };
  expect([cancelled(0.01, 0.3), cancelled(0.019, 0.3), cancelled(0.3, 0.019), cancelled(0, 0), cancelled(0.021, 0.021)]).toEqual([true, true, true, true, false]);
});

it("cancels a drawing that is one straight line, there and back", () => {
  const { onFinished } = draw([[0.2, 0.2], [0.3, 0.3], [0.5, 0.501], [0.25, 0.25]]);
  expect(onFinished.mock.calls).toEqual([[null]]);
});

it("does nothing when a pointer that did not draw goes up or moves", () => {
  const onFinished = vi.fn();
  const state = createDrawState(null, "Regular", onFinished);
  moveDrawing(state, 500, 500);
  endDrawing(state);
  expect(onFinished).not.toHaveBeenCalled();
  expect(state.drawPoints.get()).toEqual([]);
});

it("makes a rect, an ellipse and the drawing again", () => {
  const { state } = draw(TRIANGLE);
  const shape = (): unknown => rounded(state.trace.shape.get());
  const place = (): unknown => rounded(state.trace.transform.transform.get().translation);
  const free = shape();
  shapeRect(state);
  expect([shape(), place()]).toEqual([{ Rect: [0.3, 0.4] }, [0.2, 0.2, 0]]);
  shapeEllipse(state);
  expect([shape(), place()]).toEqual([{ Ellipse: [0.15, 0.2] }, [0.2, 0.2, 0]]);
  shapeFree(state);
  expect([shape(), place()]).toEqual([free, [0.2, 0.2, 0]]);
  expect(rounded(state.trace.transform.size.get())).toEqual([576, 432]);
});

it("saves nothing when it is cancelled, or without a box", () => {
  const { state, onFinished } = draw(TRIANGLE);
  cancelDrawing(state);
  state.trace.shape.set({ Path: [] });
  finishDrawing(state);
  expect(onFinished.mock.calls).toEqual([[null], [null]]);
});

it("shows an existing trace with its menu, and keeps its texts and its kind", () => {
  const existing = trace({ Rect: [0.25, 0.25] }, { transform: transformAt(0.5, 0.5), kind: "Correct", text: "t", audio: { id: "a", lib: "User" } });
  const onFinished = vi.fn();
  const state = createDrawState([3, existing], "Regular", onFinished);
  expect([state.initIndex, state.displayTrace.get(), state.menu.get() === null]).toEqual([3, true, false]);
  finishDrawing(state);
  expect(onFinished).toHaveBeenCalledWith(existing);
});

it("places the menu under the box, and more to the right when the box is wide", () => {
  const target = (shape: Trace["shape"], info: ResizeInfo): number[] => {
    setResizeInfo(info);
    const { x, y, width, height } = getMenuTarget(createDrawState([0, trace(shape, { transform: transformAt(0.5, 0.5) })], "Regular", vi.fn()).trace);
    return [x, y, width, height].map(Math.round);
  };
  // 160 px wide: x is half its width to the left. 320 px wide: half the menu's width is added.
  expect(target({ Rect: [0.1, 0.1] }, DESKTOP)).toEqual([820, 510, 160, 90]);
  expect(target({ Rect: [0.2, 0.1] }, DESKTOP)).toEqual([849, 510, 320, 90]);
  expect(target({ Rect: [0.2, 0.1] }, computeResizeInfo({ x: 0, y: 0, width: 640, height: 360 }, STAGE_EDIT))).toEqual([256, 190, 128, 36]);
});
