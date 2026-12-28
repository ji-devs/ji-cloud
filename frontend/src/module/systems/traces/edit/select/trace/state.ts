// One trace of the editor that can be selected and moved (components/src/traces/edit/select/trace/state.rs). A change
// makes a new one in its place. Consumers: edit/state.ts, edit/select, edit/draw. Cases: edit.test.tsx.
import type { Trace } from "../../../../../../contract/index";
import type { Pair, ResizeInfo } from "../../../../../../lib/stage";
import { traceSize } from "../../../utils";
import { createSelectBoxState, type SelectBoxState } from "../select-box/state";

export interface EditSelectTrace extends Trace {
  /** Design px of the shape's box, for the stage at the time it was made; 0,0 for a shape without a box. */
  readonly size: Readonly<Pair>;
  readonly selectBox: SelectBoxState;
}

export function createEditSelectTrace(raw: Trace, info: ResizeInfo): EditSelectTrace {
  const { transform, shape, kind, audio, text } = raw;
  return { transform, shape, kind, audio, text, size: traceSize(raw, info) ?? [0, 0], selectBox: createSelectBoxState(transform) };
}

/** to_raw */
export function editSelectTraceToRaw({ transform, shape, kind, audio, text }: EditSelectTrace): Trace {
  return { transform, shape, kind, audio, text };
}
