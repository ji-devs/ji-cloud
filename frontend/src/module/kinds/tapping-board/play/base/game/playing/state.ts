// The areas while the activity is played: which ones were tapped, and what each of them says.
//
// Owns: entry/module/tapping-board/play/src/base/game/playing/state.rs; PlayTrace::select and kill_playback are in actions.ts.
// Consumers: actions.ts, playing.tsx. Cases: actions.test.ts, playing.test.tsx.
import type { Trace } from "../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { TraceBubbleState } from "../../../../../../systems/traces/bubble/state";
import type { Game } from "../state";

/** Waiting until the first tap; an area that has nothing to say, or was interrupted, is IdleSelected. */
export type PlayPhase = { readonly kind: "Waiting" } | { readonly kind: "Playing"; readonly bubble: TraceBubbleState } | { readonly kind: "IdleSelected" };

export interface PlayTrace {
  readonly phase: Mutable<PlayPhase>;
  readonly inner: Trace;
}

export interface PlayState {
  readonly game: Game;
  readonly traces: readonly PlayTrace[];
  /** The area that is highlighted: the last one tapped, until its bubble ends. */
  readonly currentSet: Mutable<ReadonlySet<number>>;
  /** Every area tapped so far. */
  readonly selectedSet: Mutable<ReadonlySet<number>>;
}

/** PlayState::new. */
export function createPlayState(game: Game): PlayState {
  return {
    game,
    traces: game.base.traces.map((inner) => ({ phase: createMutable<PlayPhase>({ kind: "Waiting" }), inner })),
    currentSet: createMutable<ReadonlySet<number>>(new Set()),
    selectedSet: createMutable<ReadonlySet<number>>(new Set()),
  };
}

/** Reactive: what the area says, null while it says nothing. */
export function shownBubble({ phase }: PlayTrace): TraceBubbleState | null {
  const current = phase.signal();
  return current.kind === "Playing" ? current.bubble : null;
}
