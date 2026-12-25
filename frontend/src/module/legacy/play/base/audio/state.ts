// The three sounds the Legacy player holds at a time (entry/module/legacy/play/src/base/audio/state.rs).
// Legacy behavior: entry/module/legacy/play/src/base/audio/actions.rs:32 (PB-Q-legacy-03): stickers and activity share the
// clip, so the sound of one cuts the other's, and what waited for its end never happens.
// Consumers: base/state.ts, actions.ts. Cases: audio.test.ts.
import { createAudioSlot, type AudioSlot } from "../../../../shell/play/audio-slot";

export interface AudioManager {
  readonly clip: AudioSlot;
  readonly sidefx: AudioSlot;
  readonly bg: AudioSlot;
}

export function createAudioManager(): AudioManager {
  return { clip: createAudioSlot(), sidefx: createAudioSlot(), bg: createAudioSlot() };
}
