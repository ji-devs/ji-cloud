// A question while it is played: its areas, which of them were tapped, the wrong tries, and what is heard.
//
// Owns: entry/module/find-answer/play/src/base/game/playing/state.rs; PlayTrace::select and kill_playback are in actions.ts.
// Consumers: actions.ts, playing.tsx. Cases: actions.test.ts, playing.test.tsx.
import type { Audio, FindAnswerQuestion, Trace } from "../../../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import { createAudioSlot, type AudioSlot } from "../../../../../../shell/play/audio-slot";
import type { TraceBubbleState } from "../../../../../../systems/traces/bubble/state";
import type { Game } from "../state";

/** Waiting until something was said; an area that has nothing to say, was heard or was interrupted is IdleSelected. */
export type PlayPhase = { readonly kind: "Waiting" } | { readonly kind: "Playing"; readonly bubble: TraceBubbleState } | { readonly kind: "IdleSelected" };

export interface PlayTrace {
  readonly phase: Mutable<PlayPhase>;
  readonly inner: Trace;
}

export interface PlayState {
  readonly game: Game;
  readonly question: FindAnswerQuestion;
  readonly traces: readonly PlayTrace[];
  /** The areas that are highlighted: the answers that were found, and a wrong area until it was heard. */
  readonly selectedSet: Mutable<ReadonlySet<number>>;
  /** All answers are found: a tap does nothing more. */
  readonly ended: Mutable<boolean>;
  /** The question was over once: what still ends after that does not go on again. */
  isLeft: boolean;
  /** Wrong tries since the last answer or highlight. */
  readonly incorrectChoiceCount: Mutable<number>;
  readonly showHint: Mutable<boolean>;
  /** The question's own feedback; the view plays it. */
  readonly selectionAudio: Mutable<Audio | null>;
  /** What is heard after a tap; the next one stops it. */
  readonly selectionAudioSlot: AudioSlot;
}

/** PlayState::new. */
export function createPlayState(game: Game, question: FindAnswerQuestion): PlayState {
  return {
    game,
    question,
    traces: question.traces.map((inner) => ({ phase: createMutable<PlayPhase>({ kind: "Waiting" }), inner })),
    selectedSet: createMutable<ReadonlySet<number>>(new Set()),
    ended: createMutable(false),
    isLeft: false,
    incorrectChoiceCount: createMutable(0),
    showHint: createMutable(false),
    selectionAudio: createMutable<Audio | null>(null),
    selectionAudioSlot: createAudioSlot(),
  };
}

/** Reactive: what the area says, null while it says nothing. */
export function shownBubble({ phase }: PlayTrace): TraceBubbleState | null {
  const current = phase.signal();
  return current.kind === "Playing" ? current.bubble : null;
}
