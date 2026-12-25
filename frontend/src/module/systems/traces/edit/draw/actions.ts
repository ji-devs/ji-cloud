// Drawing with the pointer, and the shapes made of a drawing (components/src/traces/edit/draw/actions.rs).
// Cases: draw.test.ts.
import { Drag } from "../../../../../lib/drag";
import { setTranslation2d } from "../../../../../lib/math/transform";
import { crossValue } from "../../../../../lib/math/vec2";
import { getPosNormalized, getResizeInfo, getSizeFull, STAGE_EDIT, type Pair } from "../../../../../lib/stage";
import { resetTransform } from "../../../transform/state";
import { MIN_THICKNESS, MIN_HEIGHT_THRESHOLD, MIN_WIDTH_THRESHOLD } from "../config";
import type { DrawState } from "./state";
import { drawTraceBounds, drawTraceToRaw } from "./trace/state";

/** start_draw: a new drawing, in place of what was there. x and y are whole viewport px. */
export function startDrawing(state: DrawState, x: number, y: number): void {
  resetTransform(state.trace.transform);
  const info = getResizeInfo();
  state.drag.set(new Drag(x, y, 0, 0, true, undefined));
  state.drawPoints.set([getPosNormalized(info, x, y)]);
  state.menu.set(null);
  state.displayTrace.setNeq(false);
}

/** move_draw */
export function moveDrawing(state: DrawState, x: number, y: number): void {
  if (state.drag.get()?.update(x, y) === undefined) return;
  const point = getPosNormalized(getResizeInfo(), x, y);
  state.drawPoints.update((points) => [...points, point]);
}

/** Whether the drawing is so near to one straight line that nobody could press it. */
function isStraight(points: readonly Readonly<Pair>[]): boolean {
  const [first, ...rest] = points.map(([x, y]): Pair => [x * STAGE_EDIT.width, y * STAGE_EDIT.height]);
  if (first === undefined) return true;
  const steps = rest.map(([x, y]): Pair => [x - first[0], y - first[1]]);
  const longest = steps.reduce<Pair>((best, step) => (Math.hypot(...step) > Math.hypot(...best) ? step : best), [0, 0]);
  return steps.every((step) => Math.abs(crossValue(longest, step)) < MIN_THICKNESS * Math.hypot(...longest));
}

/** end_draw: shows the shape with its menu, or cancels a drawing that is too small. */
export function endDrawing(state: DrawState): void {
  if (state.drag.replace(null) === null) return;
  propagateToTrace(state, true);
  const bounds = drawTraceBounds(state.trace, false);
  if (bounds !== null && !isStraight(state.drawPoints.get()) && bounds.width >= MIN_WIDTH_THRESHOLD && bounds.height >= MIN_HEIGHT_THRESHOLD) {
    state.displayTrace.setNeq(true);
    recreateDeco(state);
  } else {
    cancelDrawing(state);
  }
}

/** recreate_deco: the transform box and the menu for the shape as it is now. */
export function recreateDeco(state: DrawState): void {
  const bounds = drawTraceBounds(state.trace, true);
  if (bounds === null) return;
  state.trace.transform.size.set(getSizeFull(getResizeInfo(), bounds.width, bounds.height));
  state.menu.set({ trace: state.trace });
}

/** propogate_to_trace: the drawn points become the shape, relative to the top left corner of their box. */
function propagateToTrace(state: DrawState, isTranslationSet: boolean): void {
  const { shape, transform } = state.trace;
  const points = state.drawPoints.get();
  shape.set({ Path: points.map(([x, y]) => [x, y]) });
  const bounds = drawTraceBounds(state.trace, false);
  if (bounds === null) return;
  shape.set({ Path: points.map(([x, y]) => [x - bounds.x, y - bounds.y]) });
  if (isTranslationSet) transform.transform.update((current) => setTranslation2d(current, bounds.x, bounds.y));
}

export function shapeFree(state: DrawState): void {
  propagateToTrace(state, false);
  recreateDeco(state);
}

export function shapeRect(state: DrawState): void {
  propagateToTrace(state, false);
  const bounds = drawTraceBounds(state.trace, true);
  if (bounds === null) return;
  state.trace.shape.set({ Rect: [bounds.width, bounds.height] });
  recreateDeco(state);
}

export function shapeEllipse(state: DrawState): void {
  propagateToTrace(state, false);
  const bounds = drawTraceBounds(state.trace, true);
  if (bounds === null) return;
  state.trace.shape.set({ Ellipse: [bounds.width / 2, bounds.height / 2] });
  state.trace.transform.transform.update((current) => setTranslation2d(current, bounds.x, bounds.y));
  recreateDeco(state);
}

/** done: a shape without a box counts as cancelled. */
export function finishDrawing(state: DrawState): void {
  state.onFinished(drawTraceBounds(state.trace, true) === null ? null : drawTraceToRaw(state.trace));
}

export function cancelDrawing(state: DrawState): void {
  state.onFinished(null);
}
