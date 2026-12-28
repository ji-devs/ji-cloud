// Reads the Talking Poster data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/poster.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:poster.
import { POSTER_MODES, POSTER_STEPS } from "../../../../lib/module-body/poster";
import { rawDecoder, readAfterLink, readAudio, readDesignBaseContent, readEditorState, readField, readOneOf, readOption } from "../../../shell/play/raw-data";
import type { RawData } from "../body";

export const decodeRaw: ReturnType<typeof rawDecoder<NonNullable<RawData["content"]>>> = rawDecoder((value) => ({
  editor_state: readField(value, "editor_state", readEditorState(POSTER_STEPS.list)),
  mode: readField(value, "mode", readOneOf(POSTER_MODES.list)),
  audio: readField(value, "audio", readOption(readAudio)),
  base: readField(value, "base", readDesignBaseContent),
  play_settings: readField(value, "play_settings", (settings) => ({
    next: readField(settings, "next", readOneOf(["AfterAudio", "ClickNext"] as const)),
    ...readAfterLink(settings),
  })),
}));
