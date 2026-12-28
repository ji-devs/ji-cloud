// Adding, changing, deleting and selecting traces (components/src/traces/edit/actions.rs).
// Consumers: the trace editor and the sidebars of the kinds that use it. Cases: edit.test.tsx.
import type { Audio, Trace, Transform } from "../../../../contract/index";
import { unwrapJi } from "../../../../lib/crash";
import { nudgeForDuplicate } from "../../../../lib/math/transform";
import { getResizeInfo } from "../../../../lib/stage";
import { startDrawing } from "./draw/actions";
import { createDrawState } from "./draw/state";
import { createEditSelectTrace, editSelectTraceToRaw } from "./select/trace/state";
import { getTrace, type TracesEditState } from "./state";

const rawAt = (state: TracesEditState, index: number): Trace => editSelectTraceToRaw(unwrapJi(getTrace(state, index)));

/** delete_index */
export function deleteTrace(state: TracesEditState, index: number): void {
  state.selectedIndex.set(null);
  state.list.update((list) => list.filter((_trace, at) => at !== index));
  state.callbacks.onDelete?.(index);
}

/** duplicate: the copy goes to the end of the list, a little to the right and up. */
export function duplicateTrace(state: TracesEditState, index: number): void {
  const raw = rawAt(state, index);
  addTrace(state, { ...raw, transform: nudgeForDuplicate(raw.transform) });
}

/** add: at the end of the list, selected. */
export function addTrace(state: TracesEditState, raw: Trace): void {
  const list = state.list.update((current) => [...current, createEditSelectTrace(raw, getResizeInfo())]);
  selectTrace(state, list.length - 1);
  state.callbacks.onAdd?.(raw);
}

export function setTraceAudio(state: TracesEditState, index: number, audio: Audio | null): void {
  changeTrace(state, index, { ...rawAt(state, index), audio });
}

export function setTraceText(state: TracesEditState, index: number, text: string | null): void {
  changeTrace(state, index, { ...rawAt(state, index), text });
}

export function changeTraceTransform(state: TracesEditState, index: number, transform: Transform): void {
  changeTrace(state, index, { ...rawAt(state, index), transform });
}

/** change: a new trace in the same place, selected. */
export function changeTrace(state: TracesEditState, index: number, raw: Trace): void {
  const trace = createEditSelectTrace(raw, getResizeInfo());
  state.list.update((list) => list.map((current, at) => (at === index ? trace : current)));
  selectTrace(state, index);
  state.callbacks.onChange?.(index, raw);
}

/** select_index: closes the menu of the trace that was selected before. */
export function selectTrace(state: TracesEditState, index: number): void {
  const before = state.selectedIndex.get();
  if (before !== null && before !== index) getTrace(state, before)?.selectBox.menuPos.setNeq(null);
  state.selectedIndex.setNeq(index);
}

/** start_draw: `replaceIndex` changes that trace; `initPoint` (viewport px) starts the line at once. */
export function startDraw(state: TracesEditState, replaceIndex: number | null, initPoint: readonly [number, number] | null): void {
  state.selectedIndex.setNeq(null);
  const existing = replaceIndex === null ? undefined : getTrace(state, replaceIndex);
  const init = replaceIndex === null || existing === undefined ? null : ([replaceIndex, editSelectTraceToRaw(existing)] as const);
  const draw = createDrawState(init, state.drawKind, (raw) => {
    if (raw !== null) {
      if (replaceIndex === null) addTrace(state, raw);
      else changeTrace(state, replaceIndex, raw);
    }
    state.phase.set({ kind: "selectable" });
  });
  if (initPoint !== null) startDrawing(draw, ...initPoint);
  state.phase.set({ kind: "draw", draw });
}
