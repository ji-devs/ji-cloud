// Drawing with the pointer, and the shapes made of a drawing (components/src/traces/edit/draw/actions.rs).
// Cases: draw.test.ts.
import { Drag } from "../../../../../lib/drag";
import { setTranslation2d } from "../../../../../lib/math/transform";
import { getPosNormalized, getPosPx, getResizeInfo, getSizeFull } from "../../../../../lib/stage";
import { resetTransform } from "../../../transform/state";
import { MIN_HEIGHT_THRESHOLD, MIN_WIDTH_THRESHOLD } from "../config";
import type { DrawState } from "./state";
import { drawTraceBounds, drawTraceToRaw } from "./trace/state";

/** start_draw: a new drawing, in place of what was there. x and y are whole viewport px. */
export function startDrawing(state: DrawState, x: number, y: number): void {
  resetTransform(state.trace.transform);
  const info = getResizeInfo();
  // Legacy behavior: components/src/traces/edit/draw/actions.rs:12,53 (PB-Q-shared-board-503): the drag starts in px of
  // the stage and moves in px of the window. The stage's offset so counts as movement: the first move starts the drag,
  // and the point of the move that starts it is lost.
  const [posX, posY] = getPosPx(info, x, y);
  state.drag.set(new Drag(posX, posY, 0, 0, false, undefined));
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

/** end_draw: shows the shape with its menu, or cancels a drawing that is too small. */
export function endDrawing(state: DrawState): void {
  if (state.drag.replace(null) === null) return;
  propagateToTrace(state, true);
  const bounds = drawTraceBounds(state.trace, false);
  if (bounds !== null && bounds.width >= MIN_WIDTH_THRESHOLD && bounds.height >= MIN_HEIGHT_THRESHOLD) {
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
