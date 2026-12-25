// Moving a selected trace (components/src/traces/edit/select/select_box/actions.rs). Cases: edit.test.tsx.
import type { Transform } from "../../../../../../contract/index";
import { Drag } from "../../../../../../lib/drag";
import { boundsFromDomNormalized } from "../../../../../../lib/math/bounds";
import { addTranslation2d } from "../../../../../../lib/math/transform";
import { getPxNormalized, getResizeInfo, type ResizeInfo } from "../../../../../../lib/stage";
import type { SelectBoxState } from "./state";

/** reset_bounds: measures the drawn shape, its stroke not included. */
export function resetBounds(state: SelectBoxState, info: ResizeInfo): void {
  state.bounds.set(state.element === undefined ? null : boundsFromDomNormalized(state.element.getBoundingClientRect(), info));
}

/** start_drag: moves from the first px, without a threshold. */
export function startDrag(state: SelectBoxState, x: number, y: number): void {
  state.drag.set(new Drag(x, y, 0, 0, true, undefined));
}

export function tryMoveDrag(state: SelectBoxState, x: number, y: number): void {
  const move = state.drag.get()?.update(x, y);
  if (move === undefined) return;
  const [diffX, diffY] = getPxNormalized(getResizeInfo(), move.diff.x, move.diff.y);
  state.transformOverride.update((transform) => addTranslation2d(transform, -diffX, -diffY));
}

/** try_end_drag: the transform the drag ended with, undefined when there was no drag. */
// Legacy behavior: components/src/traces/edit/select/select_box/actions.rs:40-47 (PB-Q-shared-board-515): a click without a
// move gives a transform too, so it counts as a change.
export function tryEndDrag(state: SelectBoxState): Transform | undefined {
  return state.drag.replace(null) === null ? undefined : state.transformOverride.get();
}
