// Reads the Shoresh Wheel data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/shoresh_wheel.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: index.test.ts.
import type { ShoreshWheelContent, ShoreshWheelPlaySettings } from "../../../../contract/index";
import { SHORESH_WHEEL_MODES, SHORESH_WHEEL_STEPS } from "../../../../lib/module-body/shoresh-wheel";
import { rawDecoder, readBool, readDesignBaseContent, readEditorState, readField, readList, readOneOf, readOption, readString, readU8, type Read } from "../../../shell/play/raw-data";
import { BINYAN_LIST, TENSE_LIST } from "../verbs/conjugate";

const readPlaySettings: Read<ShoreshWheelPlaySettings> = (value) => ({
  show_english: readField(value, "show_english", readBool),
  rounds: readField(value, "rounds", readU8),
  tries: readField(value, "tries", readOption(readU8)),
});

export const decodeRaw: ReturnType<typeof rawDecoder<ShoreshWheelContent>> = rawDecoder((value) => ({
  base: readField(value, "base", readDesignBaseContent),
  editor_state: readField(value, "editor_state", readEditorState(SHORESH_WHEEL_STEPS.list)),
  mode: readField(value, "mode", readOneOf(SHORESH_WHEEL_MODES.list)),
  roots: readField(value, "roots", readList(readString)),
  binyanim: readField(value, "binyanim", readList(readOneOf(BINYAN_LIST))),
  tenses: readField(value, "tenses", readList(readOneOf(TENSE_LIST))),
  play_settings: readField(value, "play_settings", readPlaySettings),
}));
