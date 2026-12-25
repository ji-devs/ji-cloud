// What a tap on an area does, and when the activity is over.
//
// Owns: entry/module/tapping-board/play/src/base/game/playing/actions.rs, and PlayTrace::select and kill_playback of state.rs.
// Legacy behavior: playing/actions.rs:8-28 (PB-Q-tapping-board-17): a tap counts whatever the phase of the play is.
// Consumers: playing.tsx. Cases: actions.test.ts.
import { index as at, unwrapJi } from "../../../../../../../lib/crash";
import { setPlayPhase } from "../../../../../../shell/play/entry/state";
import { stopAudio } from "../../../../../../systems/traces/bubble/actions";
import { createTraceBubbleState } from "../../../../../../systems/traces/bubble/state";
import { traceBounds } from "../../../../../../systems/traces/utils";
import type { PlayState, PlayTrace } from "./state";

/** ms an area without sound and label stays lit after a tap. */
const SILENT_AREA_LIT = 1_000;

/** PlayState::select. */
export function select(state: PlayState, index: number): void {
  for (const selected of state.selectedSet.get()) {
    const { phase } = unwrapJi(state.traces[selected]);
    const current = phase.get();
    // An area that waits keeps waiting (kill_playback).
    if (current.kind === "Waiting") continue;
    // As in playing/dom.rs:29-46: the areas are updated in their order, so the sound of an earlier area
    // stops before the new one starts. That of a later area stops after it, when its bubble goes away.
    if (current.kind === "Playing" && selected < index) stopAudio(current.bubble);
    phase.set({ kind: "IdleSelected" });
  }
  state.selectedSet.update((set) => new Set(set).add(index));
  state.currentSet.set(new Set([index]));
  say(state, at(state.traces, index));
}

/** PlayTrace::select. */
function say(state: PlayState, { inner, phase }: PlayTrace): void {
  const onEnded = (): void => {
    state.currentSet.set(new Set());
    evaluateEnd(state);
  };
  if (inner.audio === null && inner.text === null) {
    phase.set({ kind: "IdleSelected" });
    // Lit for a moment, unless another area is tapped before.
    const tapped = state.currentSet.get();
    setTimeout(() => {
      if (state.currentSet.get() === tapped && state.game.base.playPhase.get() === "Playing") onEnded();
    }, SILENT_AREA_LIT);
    return;
  }
  // Legacy behavior: playing/state.rs:61 (PB-Q-tapping-board-14): paths that mix absolute and relative commands are a crash.
  const bounds = traceBounds(inner, true);
  if (bounds === null) return;
  phase.set({ kind: "Playing", bubble: createTraceBubbleState(bounds, inner.audio, inner.text, onEnded) });
}

/** The activity is over once every area was tapped, if the teacher chose so. */
export function evaluateEnd({ game, selectedSet, traces }: PlayState): void {
  if (game.base.settings.next === "Continue") return;
  if (selectedSet.get().size >= traces.length) setPlayPhase(game.base.playPhase, { Ending: "Next" });
}
