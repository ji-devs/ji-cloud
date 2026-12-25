// Shows a trace bubble and plays its audio (components/src/traces/bubble/dom.rs). Consumers and cases: bubble/state.ts.
//
// Legacy behavior: components/src/traces/bubble/dom.rs:17-19 (PB-Q-tapping-board-03): every time the component is created
// the audio plays again, also after the bubble has ended.
// When a resize replaces the component, the new one is created before the old one goes, and the old one then drops the
// new sound: it is cut at once and the bubble does not end by its audio (bubble/dom.rs:26,32).
// Legacy behavior: components/src/traces/bubble/actions.rs:49 (PB-Q-shared-board-525): a bubble with neither audio nor
// text ends while the component is being created.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { denormalizeBoundsFixed } from "../../../../lib/math/bounds";
import { routedOnCleanup } from "../../../../lib/routed";
import { getResizeInfo } from "../../../../lib/stage";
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
    <Show when={state.text !== null} fallback={<span />}>
      <BubbleTooltip state={state} />
    </Show>
  );
}

function BubbleTooltip(props: TraceBubbleProps): JSX.Element {
  const state = untrack(() => props.state);
  const fade = state.fade.render();
  // Placed once, when it is mounted; a player builds the bubble again on a resize.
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
