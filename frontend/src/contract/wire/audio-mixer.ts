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

/** AudioHandleId(String) (mixer.rs:334-339): Rust's f64 Display of Math.random(), e.g. "0.7071067811865476". */
export type AudioHandleId = string;

/** PlayAudioMessage (mixer.rs:393-400). */
export type PlayAudioMessage = { url: string; auto_play: boolean; is_loop: boolean; settle_on_error: boolean; handle_id: AudioHandleId };

/** AudioMessageToTop (mixer.rs:374-392). `except` is a HashSet: its order is not stable; compare as a set. */
export type AudioMessageToTop =
  | { Play: PlayAudioMessage }
  | "InitSilently"
  | { PauseHandleCalled: AudioHandleId }
  | { PlayHandleCalled: AudioHandleId }
  | { PauseAll: { except: AudioHandleId[] } }
  | { PlayAll: { except: AudioHandleId[] } }
  | { HandleDropped: AudioHandleId }
  | "BroadcastContextAvailable";

/** AudioMessageFromTop (mixer.rs:403-406). */
export type AudioMessageFromTop = { DonePlaying: AudioHandleId } | { ContextAvailable: boolean };

const playAudioMessage = struct<PlayAudioMessage>("PlayAudioMessage", {
  url: field(string),
  auto_play: field(bool),
  is_loop: field(bool),
  // #[serde(default)] (mixer.rs:397)
  settle_on_error: defaultField(bool, () => false),
  handle_id: field(string),
});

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
