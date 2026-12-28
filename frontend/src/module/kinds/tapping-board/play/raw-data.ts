// Reads the Listen & Learn data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/tapping_board.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:tapping-board.
import type { TappingBoardContent } from "../../../../contract/index";
import { TAPPING_BOARD_MODES, TAPPING_BOARD_STEPS } from "../../../../lib/module-body/tapping-board";
import { rawDecoder, readDesignBaseContent, readEditorState, readField, readList, readOneOf, readTrace } from "../../../shell/play/raw-data";

export const decodeRaw: ReturnType<typeof rawDecoder<TappingBoardContent>> = rawDecoder((value) => ({
  base: readField(value, "base", readDesignBaseContent),
  editor_state: readField(value, "editor_state", readEditorState(TAPPING_BOARD_STEPS.list)),
  mode: readField(value, "mode", readOneOf(TAPPING_BOARD_MODES.list)),
  traces: readField(value, "traces", readList(readTrace)),
  play_settings: readField(value, "play_settings", (settings) => ({
    hint: readField(settings, "hint", readOneOf(["None", "Highlight"] as const)),
    next: readField(settings, "next", readOneOf(["Continue", "SelectAll"] as const)),
  })),
}));
