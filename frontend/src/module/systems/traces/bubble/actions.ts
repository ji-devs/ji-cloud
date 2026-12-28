// When a trace bubble ends, and its audio (components/src/traces/bubble/actions.rs). Cases: bubble.test.tsx.
import { audioMixer, audioPathLib } from "../../../../lib/audio/index";
import type { TraceBubbleState } from "./state";

/** play_audio: replaces the handle of an earlier showing. */
export function playAudio(state: TraceBubbleState): void {
  const previous = state.audioHandle;
  state.audioHandle = state.audio === null ? undefined : audioMixer.playOnEnded(audioPathLib(state.audio), false, () => onAudioEnded(state));
  previous?.drop();
}

export function stopAudio(state: TraceBubbleState): void {
  state.audioHandle?.drop();
  state.audioHandle = undefined;
}

function onAudioEnded(state: TraceBubbleState): void {
  state.hasAudioEnded = true;
  evaluateAllEnded(state);
}

export function onFadeEnded(state: TraceBubbleState): void {
  state.hasFadeEnded = true;
  evaluateAllEnded(state);
}

/** reset_ended: what a bubble does not have counts as ended. */
export function resetEnded(state: TraceBubbleState): void {
  state.hasFadeEnded = state.text === null;
  state.hasAudioEnded = state.audio === null;
}

function isEnded({ endPolicy, audio, hasFadeEnded, hasAudioEnded }: TraceBubbleState): boolean {
  switch (endPolicy) {
    case "any":
      return hasFadeEnded || hasAudioEnded;
    case "all":
      return hasFadeEnded && hasAudioEnded;
    // The text may still be fading when the audio ends: a short sound does not keep the student waiting.
    case "audioThenFade":
      return audio === null ? hasFadeEnded : hasAudioEnded;
  }
}

export function evaluateAllEnded(state: TraceBubbleState): void {
  if (state.hasDispatchedEnded || !isEnded(state)) return;
  state.hasDispatchedEnded = true;
  state.onEnded?.();
}
