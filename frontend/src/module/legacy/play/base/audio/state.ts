// The three sounds the Legacy player holds at a time (entry/module/legacy/play/src/base/audio/state.rs).
// Stickers and activity share the clip, so that two voices never speak at once.
// Consumers: base/state.ts, actions.ts. Cases: audio.test.ts.
import { createAudioSlot, type AudioSlot } from "../../../../shell/play/audio-slot";

export interface AudioManager {
  readonly clip: AudioSlot;
  readonly sidefx: AudioSlot;
  readonly bg: AudioSlot;
  /** What the activity does once nothing speaks any more. */
  onClipEnded: (() => void) | undefined;
}

export function createAudioManager(): AudioManager {
  return { clip: createAudioSlot(), sidefx: createAudioSlot(), bg: createAudioSlot(), onClipEnded: undefined };
}
