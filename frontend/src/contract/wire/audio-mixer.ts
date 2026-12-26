// Audio mixer messages between a module iframe and the top window that owns the audio pool.
//
// Owns: AudioMessageToTop and AudioMessageFromTop (frontend/apps/crates/components/src/audio/mixer/mixer.rs:333-406),
// both sent inside the IframeAction envelope, with encoders that write the old bytes and decoders that accept what
// mixer.rs:37 (top window) and mixer_iframe.rs:35 (iframe) accepted. Both receivers use serde-wasm-bindgen 0.6.5;
// the top window also ignores a message without a source or from itself (mixer.rs:34-36).
// External contract: the frame messages of the audio mixer; consumers are lib/audio and every player that
// plays audio inside an iframe, the Legacy player included.
// Cases: none of its own (the consuming slices add them); audio-mixer.test.ts and serde-wasm-bindgen.test.ts check the goldens.
import { envelope } from "./iframe.ts";
import { bool, content, defaultField, externalEnum, field, hashSet, string, struct, unit, type Schema } from "./serde-wasm-bindgen.ts";

// mixer.rs:334-339: Rust's f64 Display of Math.random(), e.g. "0.7071067811865476"
/** Tells one playing sound from the others. Random. */
export type AudioHandleId = string;

// mixer.rs:393-400
/** A sound to play. */
export type PlayAudioMessage = {
  /** The address of the sound file. */
  url: string;
  /** Whether it starts at once. Otherwise it waits for `PlayHandleCalled`. */
  auto_play: boolean;
  /** Whether it starts again each time it ends. */
  is_loop: boolean;
  /** Whether a sound that can't play counts as one that has ended, so that nobody waits for it forever. */
  settle_on_error: boolean;
  /** The id that the later messages about this sound use. */
  handle_id: AudioHandleId;
};

// mixer.rs:374-392
/**
 * What a module player asks of the window that plays its sound. A browser plays sound only in a window that the
 * student has clicked in, so the module's own iframe can't.
 *
 * - **From:** a module player, with `audioMixer` (`lib/audio`), which sends these by itself.
 * - **To:** the JIG player around it. It listens only to the module it shows.
 *
 * `except` is a list whose order means nothing.
 */
export type AudioMessageToTop =
  /** Plays this sound. */
  | { Play: PlayAudioMessage }
  /** Unlocks the sound, without playing anything. For the first click. */
  | "InitSilently"
  /** Pauses this sound. */
  | { PauseHandleCalled: AudioHandleId }
  /** Lets this sound go on. */
  | { PlayHandleCalled: AudioHandleId }
  /** Pauses every sound but these. */
  | { PauseAll: { except: AudioHandleId[] } }
  /** Lets every sound but these go on. */
  | { PlayAll: { except: AudioHandleId[] } }
  /** Stops this sound for good. Its id can't be used again. */
  | { HandleDropped: AudioHandleId }
  /** Asks whether the sound is unlocked. The answer is `ContextAvailable`. */
  | "BroadcastContextAvailable";

// mixer.rs:403-406
/**
 * What the window that plays the sound tells the module players in it.
 *
 * - **From:** the JIG player, to every module player it shows.
 * - **To:** `audioMixer` (`lib/audio`) in the module player.
 */
export type AudioMessageFromTop =
  /** This sound has ended. */
  | { DonePlaying: AudioHandleId }
  /** Whether the sound is unlocked: the answer to `BroadcastContextAvailable`, also sent when it changes. */
  | { ContextAvailable: boolean };

const playAudioMessage = struct<PlayAudioMessage>("PlayAudioMessage", {
  url: field(string),
  auto_play: field(bool),
  is_loop: field(bool),
  // #[serde(default)] (mixer.rs:397)
  settle_on_error: defaultField(bool, () => false),
  handle_id: field(string),
});

/** Reads and writes {@link AudioMessageToTop}. */
export const audioMessageToTop: Schema<AudioMessageToTop> = externalEnum("AudioMessageToTop", {
  Play: content(playAudioMessage),
  InitSilently: unit(),
  PauseHandleCalled: content(string),
  PlayHandleCalled: content(string),
  PauseAll: content(struct<{ except: AudioHandleId[] }>("PauseAll", { except: field(hashSet(string)) })),
  PlayAll: content(struct<{ except: AudioHandleId[] }>("PlayAll", { except: field(hashSet(string)) })),
  HandleDropped: content(string),
  BroadcastContextAvailable: unit(),
});

/** Reads and writes {@link AudioMessageFromTop}. */
export const audioMessageFromTop: Schema<AudioMessageFromTop> = externalEnum("AudioMessageFromTop", {
  DonePlaying: content(string),
  ContextAvailable: content(bool),
});

/** The two mixer receivers, keyed by the names fixtures/receivers.json uses. */
export const audioMixerReceivers = {
  "mixer-top": {
    schema: envelope("IframeAction", audioMessageToTop),
    version: "0.6.5",
    source: "frontend/apps/crates/components/src/audio/mixer/mixer.rs:37",
  },
  "mixer-iframe": {
    schema: envelope("IframeAction", audioMessageFromTop),
    version: "0.6.5",
    source: "frontend/apps/crates/components/src/audio/mixer/mixer_iframe.rs:35",
  },
} as const;
