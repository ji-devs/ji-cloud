// Reads the Alef-Bet Wheel data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/alef_bet_wheel.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: index.test.ts.
import type { AlefBetWheelContent, AlefBetWheelPlaySettings, BalloonSpeed, WheelSound, WheelWord } from "../../../../contract/index";
import { ALEF_BET_WHEEL_MODES, ALEF_BET_WHEEL_STEPS, WHEEL_LETTERS, WHEEL_VOWELS } from "../../../../lib/module-body/alef-bet-wheel";
import {
  rawDecoder,
  readAudio,
  readBool,
  readDesignBaseContent,
  readEditorState,
  readField,
  readImage,
  readList,
  readOneOf,
  readOption,
  readString,
  readU32,
  readU8,
  readUuid,
  type Read,
} from "../../../shell/play/raw-data";

const SPEEDS: readonly BalloonSpeed[] = ["Slow", "Medium", "Fast"];

const readLetter = readOneOf(WHEEL_LETTERS);
const readVowel = readOneOf(WHEEL_VOWELS);

const readSound: Read<WheelSound> = (value) => ({
  letter: readField(value, "letter", readLetter),
  vowel: readField(value, "vowel", readOption(readVowel)),
});

const readWord: Read<WheelWord> = (value) => ({
  id: readField(value, "id", readUuid),
  text: readField(value, "text", readString),
  meaning: readField(value, "meaning", readString),
  parts: readField(value, "parts", readList((part) => ({ text: readField(part, "text", readString), sound: readField(part, "sound", readOption(readSound)) }))),
  image: readField(value, "image", readOption(readImage)),
  audio: readField(value, "audio", readOption(readAudio)),
});

const readPlaySettings: Read<AlefBetWheelPlaySettings> = (value) => ({
  show_english: readField(value, "show_english", readBool),
  play_sounds: readField(value, "play_sounds", readBool),
  rounds: readField(value, "rounds", readU8),
  tries: readField(value, "tries", readOption(readU8)),
  time_limit: readField(value, "time_limit", readU32),
  allow_skip: readField(value, "allow_skip", readBool),
  balloon_speed: readField(value, "balloon_speed", readOneOf(SPEEDS)),
  tricky: readField(value, "tricky", readBool),
  play_words: readField(value, "play_words", readBool),
  blend_slider: readField(value, "blend_slider", readBool),
});

export const decodeRaw: ReturnType<typeof rawDecoder<AlefBetWheelContent>> = rawDecoder((value) => ({
  base: readField(value, "base", readDesignBaseContent),
  editor_state: readField(value, "editor_state", readEditorState(ALEF_BET_WHEEL_STEPS.list)),
  mode: readField(value, "mode", readOneOf(ALEF_BET_WHEEL_MODES.list)),
  letters: readField(value, "letters", readList(readLetter)),
  vowels: readField(value, "vowels", readList(readVowel)),
  sounds: readField(value, "sounds", readList(readSound)),
  words: readField(value, "words", readList(readWord)),
  play_settings: readField(value, "play_settings", readPlaySettings),
}));
