// The trace editor: the list of traces, which one is selected, and whether one is being drawn
// (components/src/traces/edit/state.rs).
// Consumers: the editors of Drag & Drop, Tapping Board and Find Answer. Cases: edit.test.tsx.
import type { Audio, Trace, TraceKind } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { getResizeInfo } from "../../../../lib/stage";
import type { DrawState } from "./draw/state";
import { createEditSelectTrace, editSelectTraceToRaw, type EditSelectTrace } from "./select/trace/state";

export type { EditSelectTrace };

export interface TracesEditCallbacks {
  readonly onAdd?: ((trace: Trace) => void) | undefined;
  readonly onDelete?: ((index: number) => void) | undefined;
  readonly onChange?: ((index: number, trace: Trace) => void) | undefined;
}

export type TracesEditPhase = { readonly kind: "selectable" } | { readonly kind: "draw"; readonly draw: DrawState };

export interface TracesEditState {
  readonly list: Mutable<readonly EditSelectTrace[]>;
  readonly selectedIndex: Mutable<number | null>;
  readonly phase: Mutable<TracesEditPhase>;
  readonly callbacks: TracesEditCallbacks;
  /** The kind of the next new trace. */
  drawKind: TraceKind;
}

/** from_raw */
export function createTracesEditState(raw: readonly Trace[], drawKind: TraceKind, callbacks: TracesEditCallbacks): TracesEditState {
  const info = getResizeInfo();
  return {
    list: createMutable<readonly EditSelectTrace[]>(raw.map((trace) => createEditSelectTrace(trace, info))),
    selectedIndex: createMutable<number | null>(null),
    phase: createMutable<TracesEditPhase>({ kind: "selectable" }),
    callbacks,
    drawKind,
  };
}

/** to_raw */
export function tracesToRaw(state: TracesEditState): Trace[] {
  return state.list.get().map(editSelectTraceToRaw);
}

/** get */
export function getTrace(state: TracesEditState, index: number): EditSelectTrace | undefined {
  return state.list.get()[index];
}

export function getTraceText(state: TracesEditState, index: number): string | null {
  return getTrace(state, index)?.text ?? null;
}

/** audio_signal: the tracked read. */
export function traceAudioSignal(state: TracesEditState, index: number): Audio | null {
  return state.list.signal()[index]?.audio ?? null;
}
