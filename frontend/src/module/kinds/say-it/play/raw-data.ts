// Reads the Say It data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/say_it.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: player.test.tsx.
import type { SayItContent, SayItItem, SayItPlaySettings, SayItPronunciation, SayItUnit } from "../../../../contract/index";
import { SAY_IT_STEPS } from "../../../../lib/module-body/say-it";
import {
  rawDecoder,
  readAudio,
  readBackgrounds,
  readBool,
  readEditorState,
  readField,
  readList,
  readModuleAssist,
  readOneOf,
  readOption,
  readString,
  readThemeId,
  readU8,
  readUuid,
  type Read,
} from "../../../shell/play/raw-data";

const UNITS: readonly SayItUnit[] = ["Words", "Sentences"];
const PRONUNCIATIONS: readonly SayItPronunciation[] = ["Israeli", "Ashkenazi"];

const readItem: Read<SayItItem> = (value) => ({
  id: readField(value, "id", readUuid),
  text: readField(value, "text", readString),
  transliteration: readField(value, "transliteration", readString),
  audio: readField(value, "audio", readOption(readAudio)),
});

const readPlaySettings: Read<SayItPlaySettings> = (value) => ({
  tries: readField(value, "tries", readU8),
  pass_mark: readField(value, "pass_mark", readOption(readU8)),
  counts_in_score: readField(value, "counts_in_score", readBool),
});

export const decodeRaw: ReturnType<typeof rawDecoder<SayItContent>> = rawDecoder((value) => ({
  editor_state: readField(value, "editor_state", readEditorState(SAY_IT_STEPS.list)),
  theme: readField(value, "theme", readThemeId),
  backgrounds: readField(value, "backgrounds", readBackgrounds),
  instructions: readField(value, "instructions", readModuleAssist),
  passed: readField(value, "passed", readModuleAssist),
  not_yet: readField(value, "not_yet", readModuleAssist),
  unit: readField(value, "unit", readOneOf(UNITS)),
  pronunciation: readField(value, "pronunciation", readOneOf(PRONUNCIATIONS)),
  items: readField(value, "items", readList(readItem)),
  play_settings: readField(value, "play_settings", readPlaySettings),
}));
