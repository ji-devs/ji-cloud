// The Memory board until every pair is found, and what ends the play then.
//
// Owns: entry/module/memory/play/src/base/stage/dom.rs and Base::all_cards_ended_signal (base/state.rs:142-166).
// Legacy behavior: entry/module/memory/play/src/base/stage/dom.rs:11, 27 (PB-Q-memory-30): the end handler and the
// board each wait on their own; they start and end together, so one wait stands for both here.
// Consumers: base.tsx. Cases: ../base.test.tsx, ../../index.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { moduleAssistHasContent } from "../../../../../../lib/module-body/body";
import { createMutable } from "../../../../../../lib/mutable";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../../../../../lib/routed";
import { setPlayPhase } from "../../../../../shell/play/entry/state";
import { hasEnded } from "../card/state";
import { ENDED_THROTTLE_MS, type Base } from "../state";
import { Game } from "./game/game";

export interface StageProps {
  readonly state: Base;
}

/** What ends a play: the sound stops, then the feedback shows or the player moves on. */
function endGame(state: Base): void {
  state.audio.set(undefined);
  if (moduleAssistHasContent(state.endFeedback)) state.feedback.set(state.endFeedback);
  else setPlayPhase(state.playPhase, { Ending: "Next" });
}

export function Stage(props: StageProps): JSX.Element {
  const state = untrack(() => props.state);
  // Legacy behavior: entry/module/memory/play/src/base/state.rs:142-166 (PB-T045-001, PB-Q-memory-28): a game without
  // cards is over as it appears: the throttle lets its first value through, and that is already the end. It happens
  // here and not in an effect, so that it comes before the shell's first feedback message and before the play starts.
  const isEmpty = state.cards.length === 0;
  if (isEmpty) endGame(state);
  return (
    <span data-slot="main">
      <Show when={!isEmpty}>
        <RunningStage state={state} />
      </Show>
    </span>
  );
}

function RunningStage(props: StageProps): JSX.Element {
  const state = untrack(() => props.state);
  const throttleOver = createMutable(false);
  // Every card has landed in the sidebar and the last sounds are over.
  const ended = routedMemo(() => throttleOver.signal() && state.cards.every(hasEnded) && state.flipState.signal().length === 0);

  routedOnSettled(() => {
    const timer = setTimeout(() => throttleOver.set(true), ENDED_THROTTLE_MS);
    return () => clearTimeout(timer);
  });
  routedEffect(
    () => ended(),
    (isOver) => {
      if (isOver) endGame(state);
    },
  );
  return (
    <Show when={emitted(ended) === false}>
      <Game state={state} />
    </Show>
  );
}
