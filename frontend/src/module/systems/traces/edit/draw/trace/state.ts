// The trace being drawn or redrawn (components/src/traces/edit/draw/trace/state.rs). Consumers: edit/draw.
// Cases: draw.test.ts.
import type { Audio, Trace, TraceKind, TraceShape } from "../../../../../../contract/index";
import type { Bounds } from "../../../../../../lib/math/bounds";
import { identityTransform } from "../../../../../../lib/module-body/body";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { createTransformState, type TransformState } from "../../../../transform/state";
import { traceBounds } from "../../../utils";

export interface DrawTrace {
  readonly transform: TransformState;
  readonly shape: Mutable<TraceShape>;
  readonly kind: TraceKind;
  readonly audio: Audio | null;
  readonly text: string | null;
}

/** `onActionFinished`: the transform box was moved, turned or resized. */
export function createDrawTrace(raw: Trace | null, defaultKind: TraceKind, onActionFinished: () => void): DrawTrace {
  const { transform, shape, kind, audio, text } = raw ?? { transform: identityTransform(), shape: { Path: [] }, kind: defaultKind, audio: null, text: null };
  return {
    transform: createTransformState(transform, null, false, { onActionFinished }),
    shape: createMutable<TraceShape>(shape),
    kind,
    audio,
    text,
  };
}

/** to_raw */
export function drawTraceToRaw(trace: DrawTrace): Trace {
  return { transform: trace.transform.transform.get(), shape: trace.shape.get(), kind: trace.kind, audio: trace.audio, text: trace.text };
}

/** calc_bounds */
export function drawTraceBounds(trace: DrawTrace, addOffset: boolean): Bounds | null {
  return traceBounds({ shape: trace.shape.get(), transform: trace.transform.transform.get() }, addOffset);
}
