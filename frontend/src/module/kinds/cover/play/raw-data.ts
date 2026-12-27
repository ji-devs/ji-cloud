// Reads the Cover data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/cover.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:cover.
import type { CoverContent } from "../../../../contract/index";
import { COVER_STEPS } from "../../../../lib/module-body/cover";
import { rawDecoder, readAfterLink, readAudio, readDesignBaseContent, readEditorState, readField, readOneOf, readOption } from "../../../shell/play/raw-data";

export const decodeRaw: ReturnType<typeof rawDecoder<CoverContent>> = rawDecoder((value) => ({
  base: readField(value, "base", readDesignBaseContent),
  editor_state: readField(value, "editor_state", readEditorState(COVER_STEPS.list)),
  audio: readField(value, "audio", readOption(readAudio)),
  play_settings: readField(value, "play_settings", (settings) => ({
    next: readField(settings, "next", readOneOf(["Auto", "AfterAudio", "ClickNext"] as const)),
    ...readAfterLink(settings),
  })),
}));
