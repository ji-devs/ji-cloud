// The preview of an area: its label beside it, and its audio.
//
// Owns: entry/module/tapping-board/edit/src/base/sidebar/step_3/actions.rs.
// Consumers: ./step-3.tsx. Cases: ../sidebar.test.tsx.
import { unwrapJi } from "../../../../../../../lib/crash";
import { setUnsetBubble } from "../../../../../../systems/traces/bubble/state";
import { getTrace } from "../../../../../../systems/traces/edit/state";
import type { Base } from "../../state";

/** Shows what is saved, on the stage (../../main/main.tsx), until it ends. */
export function startPreview(base: Base, index: number): void {
  const { selectBox, audio, text } = unwrapJi(getTrace(base.traces, index));
  const bounds = unwrapJi(selectBox.bounds.get());
  setUnsetBubble(bounds, audio, text, unwrapJi(base.tracesMeta.get()[index]).bubble);
}
