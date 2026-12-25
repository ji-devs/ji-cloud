// One thing that can have a recording (frontend/apps/crates/entry/kids/src/kidzone/studio/voice.rs:47-94).
//
// Consumers: the studio and the editors whose parts can be recorded. Cases: voice.test.tsx.
import type { Audio } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";

/** Starting waits for the microphone. */
export type Doing = "Nothing" | "Starting" | "Recording" | "Saving" | "Playing";

export interface Voice {
  readonly audio: Mutable<Audio | null>;
  /** The JIG can do without it */
  readonly optional: boolean;
  readonly doing: Mutable<Doing>;
  readonly seconds: Mutable<number>;
  /** Counts the recordings that were stopped, by the button or by the clock */
  stopped: number;
}

export function createVoice(audio: Audio | null, options: { readonly optional?: boolean } = {}): Voice {
  return {
    audio: createMutable(audio),
    optional: options.optional ?? false,
    doing: createMutable<Doing>("Nothing"),
    seconds: createMutable(0),
    stopped: 0,
  };
}

/** A tracked read. */
export function isRecorded(voice: Voice): boolean {
  return voice.audio.signal() !== null;
}
