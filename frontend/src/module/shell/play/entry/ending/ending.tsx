// The end of a play, which shows nothing: it tells the JIG player to go on.
//
// Owns: components/src/module/_common/play/entry/ending/dom.rs. Consumers: entry.tsx, one per Ending phase.
// Cases: ../entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { postToJigPlayer } from "../../../../../lib/iframe";
import { routedOnSettled } from "../../../../../lib/routed";
import { logInfo } from "../../log";
import type { ModuleEnding } from "../state";
import { createEndingState, ENDING_FINISHED_MS } from "./state";

export interface EndingProps {
  /** Read once. */
  readonly kind: ModuleEnding | null;
}

export function Ending(props: EndingProps): JSX.Element {
  const state = createEndingState(untrack(() => props.kind));
  routedOnSettled(() => {
    // Legacy behavior: components/src/module/_common/play/entry/ending/dom.rs:16-29 (PB-Q-shared-board-117): the
    // Positive and Negative endings do nothing.
    if (state.kind === "Next") {
      logInfo("ending is next, transitioning...");
      if (!postToJigPlayer("Next").ok) logInfo("Couldn't post message to player... redirect!");
    }
    if (state.kind === null) return;
    // Legacy behavior: components/src/module/_common/play/entry/ending/dom.rs:31-54 (PB-Q-base-23): nothing follows
    // from the time being over.
    const timer = setTimeout(() => state.endingFinished.setNeq(true), ENDING_FINISHED_MS);
    return () => clearTimeout(timer);
  });
  return <span />;
}
