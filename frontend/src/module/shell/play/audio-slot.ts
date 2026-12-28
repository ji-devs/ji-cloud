// The one sound a player holds: starting the next one stops it.
//
// Owns: the `RefCell<Option<AudioHandle>>` every player state and the card's play-audio-on-click keep. The new sound
// starts before the old one stops, because Rust makes the new handle before it drops the one it replaces.
// Consumers: module/groups/cards/play/card, module/kinds/*/play.
// Cases: audio-slot.test.ts.
import type { AudioHandle } from "../../../lib/audio";

export interface AudioSlot {
  /** Holds `handle` (already playing) and drops the one held before; undefined only drops. */
  set(handle: AudioHandle | undefined): void;
}

export function createAudioSlot(): AudioSlot {
  let held: AudioHandle | undefined;
  return {
    set(handle) {
      const previous = held;
      held = handle;
      previous?.drop();
    },
  };
}
