// The bubble with a trace's text and the sound of its audio (components/src/traces/bubble/state.rs).
//
// Owns: what a bubble shows and when it counts as ended. Consumers: the players and editors of Tapping Board and Find
// Answer. Cases: bubble.test.tsx.
//
// Legacy behavior: components/src/traces/bubble/state.rs:90-106 (PB-Q-tapping-board-09): a bubble whose component goes
// away early stays set, and shows and sounds again when its place is shown again.
import type { Audio } from "../../../../contract/index";
import type { AudioHandle } from "../../../../lib/audio/index";
import type { Bounds } from "../../../../lib/math/bounds";
import type { Mutable } from "../../../../lib/mutable";
import { createFade, type Fade } from "../../../../ui/animation/fade";
import { onFadeEnded } from "./actions";

/** ms the text takes to fade out. */
export const BUBBLE_FADE_DURATION = 6_000;

/** "audioThenFade": with audio the end of the audio counts, without it the end of the fade. */
export type EndPolicy = "any" | "all" | "audioThenFade";

export interface TraceBubbleState {
  /** Normalized, with the trace's translation. */
  readonly bounds: Bounds;
  readonly audio: Audio | null;
  /** null: no tooltip. */
  readonly text: string | null;
  readonly fade: Fade;
  endPolicy: EndPolicy;
  /** Called at most once in the bubble's life. */
  readonly onEnded: (() => void) | undefined;
  audioHandle: AudioHandle | undefined;
  hasFadeEnded: boolean;
  hasAudioEnded: boolean;
  hasDispatchedEnded: boolean;
}

export function createTraceBubbleState(bounds: Bounds, audio: Audio | null, text: string | null, onEnded?: () => void): TraceBubbleState {
  const state: TraceBubbleState = {
    bounds,
    audio,
    text,
    fade: createFade({ kind: "out", duration: BUBBLE_FADE_DURATION, hideOnFinished: true, onFinished: () => onFadeEnded(state) }),
    endPolicy: "audioThenFade",
    onEnded,
    audioHandle: undefined,
    hasFadeEnded: false,
    hasAudioEnded: false,
    hasDispatchedEnded: false,
  };
  return state;
}

/** set_unset_mutable: puts a new bubble in `mutable` and empties it when the bubble has ended. */
export function setUnsetBubble(bounds: Bounds, audio: Audio | null, text: string | null, mutable: Mutable<TraceBubbleState | null>): void {
  mutable.set(createTraceBubbleState(bounds, audio, text, () => mutable.set(null)));
}
