// Shows a trace bubble and plays its audio (components/src/traces/bubble/dom.rs). Consumers and cases: bubble/state.ts.
//
// Every time the component is created the audio plays again. A resize places only the text anew.
// A bubble with neither audio nor text ends at once: who shows it decides what happens then.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { denormalizeBoundsFixed } from "../../../../lib/math/bounds";
import { routedOnCleanup } from "../../../../lib/routed";
import { getResizeInfo, resizeInfo } from "../../../../lib/stage";
import { OverlayTooltipBubble } from "../../../../ui/overlay-tooltip-bubble/overlay-tooltip-bubble";
import { evaluateAllEnded, playAudio, resetEnded, stopAudio } from "./actions";
import type { TraceBubbleState } from "./state";

/** rem */
const MAX_WIDTH = 200;

export interface TraceBubbleProps {
  /** Read once: mount another one for another bubble. */
  state: TraceBubbleState;
}

export function TraceBubble(props: TraceBubbleProps): JSX.Element {
  const state = untrack(() => props.state);
  resetEnded(state);
  playAudio(state);
  evaluateAllEnded(state);
  routedOnCleanup(() => stopAudio(state));
  return (
    <Show when={state.text !== null && resizeInfo()} fallback={<span />} keyed>
      {(_info) => <BubbleTooltip state={state} />}
    </Show>
  );
}

function BubbleTooltip(props: TraceBubbleProps): JSX.Element {
  const state = untrack(() => props.state);
  const fade = state.fade.render();
  // Placed once, when it is mounted.
  const target = (): DOMRect => {
    const bounds = denormalizeBoundsFixed(state.bounds, getResizeInfo());
    if (isDebugLog(REMOTE_TARGET)) console.info(bounds);
    return new DOMRect(bounds.x, bounds.y, bounds.width, bounds.height);
  };
  return (
    <OverlayTooltipBubble
      container="mainOrWindow"
      target={target}
      targetAnchor="bm"
      contentAnchor="oppositeV"
      strategy="track"
      maxWidth={MAX_WIDTH}
      host={{ "data-testid": "traces.bubble", get style() { return fade(); } }}
    >
      {state.text}
    </OverlayTooltipBubble>
  );
}
