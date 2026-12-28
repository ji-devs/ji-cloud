// Reads the Word Puzzles data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/word_puzzles.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:word-puzzles.
import type {
  Clue,
  CrosswordEntry,
  CrosswordLayout,
  Direction,
  GridSize,
  Origin,
  Placement,
  Timer,
  WordItem,
  WordLanguage,
  WordPuzzlesContent,
  WordPuzzlesPlaySettings,
  WordSearchLayout,
} from "../../../../contract/index";
import { DIRECTION_DELTA, WORD_PUZZLES_MODES, WORD_PUZZLES_STEPS } from "../../../../lib/module-body/word-puzzles";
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
  readVariant,
  refuse,
  type Read,
} from "../../../shell/play/raw-data";
import { AGE_BANDS } from "../../../../lib/module-body/word-puzzles/domain";

const U16_MAX = 0xffff;
const ORIGINS: readonly Origin[] = ["Suggested", "Teacher"];
const LANGUAGES: readonly WordLanguage[] = ["English", "Hebrew"];
const DIRECTIONS: readonly Direction[] = ["Across", "Down", "DiagonalDown", "DiagonalUp", "AcrossBack", "DownBack", "DiagonalDownBack", "DiagonalUpBack"] satisfies (keyof typeof DIRECTION_DELTA)[];

const readU16: Read<number> = (value) => {
  const number = readU32(value);
  return number <= U16_MAX ? number : refuse("u16");
};

const readMode = readOneOf(WORD_PUZZLES_MODES.list);

const readClue: Read<Clue> = (value) => ({
  text: readField(value, "text", readString),
  origin: readField(value, "origin", readOneOf(ORIGINS)),
  image: readField(value, "image", readOption(readImage)),
  audio: readField(value, "audio", readOption(readAudio)),
});

const readWord: Read<WordItem> = (value) => ({
  id: readField(value, "id", readUuid),
  text: readField(value, "text", readString),
  origin: readField(value, "origin", readOneOf(ORIGINS)),
  image: readField(value, "image", readOption(readImage)),
  audio: readField(value, "audio", readOption(readAudio)),
  clue: readField(value, "clue", readClue),
});

const readGridSize: Read<GridSize> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Fixed") return { Fixed: readU8(content) };
  return name === "Auto" && (content ?? null) === null ? "Auto" : refuse("Auto, Fixed");
};

const readPlacement: Read<Placement> = (value) => ({
  word_id: readField(value, "word_id", readUuid),
  row: readField(value, "row", readU8),
  col: readField(value, "col", readU8),
  dir: readField(value, "dir", readOneOf(DIRECTIONS)),
});

const readWordSearch: Read<WordSearchLayout> = (value) => ({
  size: readField(value, "size", readU8),
  cells: readField(value, "cells", readList(readString)),
  placements: readField(value, "placements", readList(readPlacement)),
  seed: readField(value, "seed", readU32),
  grid_size: readField(value, "grid_size", readGridSize),
});

const readEntry: Read<CrosswordEntry> = (value) => ({
  word_id: readField(value, "word_id", readUuid),
  row: readField(value, "row", readU8),
  col: readField(value, "col", readU8),
  across: readField(value, "across", readBool),
  number: readField(value, "number", readU8),
});

const readCrossword: Read<CrosswordLayout> = (value) => ({
  rows: readField(value, "rows", readU8),
  cols: readField(value, "cols", readU8),
  entries: readField(value, "entries", readList(readEntry)),
  unplaced: readField(value, "unplaced", readList(readUuid)),
  seed: readField(value, "seed", readU32),
});

const readTimer: Read<Timer> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "CountDown") return { CountDown: { seconds: readField(content, "seconds", readU16) } };
  return readOneOf(["Off", "CountUp"] as const)(value);
};

const readPlaySettings: Read<WordPuzzlesPlaySettings> = (value) => ({
  directions: readField(value, "directions", (directions) => ({
    across: readField(directions, "across", readBool),
    down: readField(directions, "down", readBool),
    diagonal: readField(directions, "diagonal", readBool),
    backwards: readField(directions, "backwards", readBool),
  })),
  word_list_shows: readField(value, "word_list_shows", readOneOf(["Words", "Pictures", "SoundOnly", "Clues"] as const)),
  timer: readField(value, "timer", readTimer),
  hints: readField(value, "hints", readBool),
  play_word_sound: readField(value, "play_word_sound", readBool),
  show_score: readField(value, "show_score", readBool),
  crossword_input: readField(value, "crossword_input", readOneOf(["Keyboard", "LetterTiles"] as const)),
  check_answers: readField(value, "check_answers", readOneOf(["AtTheEnd", "AsTheyType"] as const)),
});

export const decodeRaw: ReturnType<typeof rawDecoder<WordPuzzlesContent>> = rawDecoder((value) => {
  const bank = readField(
    value,
    "assess_review",
    readOption((settings) => ({
      questions_per_play: readField(settings, "questions_per_play", readU8),
      ai_mode: readField(settings, "ai_mode", readOption(readMode)),
    })),
  );
  return {
    base: readField(value, "base", readDesignBaseContent),
    editor_state: readField(value, "editor_state", readEditorState(WORD_PUZZLES_STEPS.list)),
    mode: readField(value, "mode", readMode),
    topic: readField(value, "topic", (topic) => {
      const clueLanguage = readField(topic, "clue_language", readOption(readOneOf(LANGUAGES)));
      return {
        text: readField(topic, "text", readString),
        age: readField(topic, "age", readOneOf(AGE_BANDS)),
        language: readField(topic, "language", readOneOf(LANGUAGES)),
        ...(clueLanguage === null ? {} : { clue_language: clueLanguage }),
      };
    }),
    words: readField(value, "words", readList(readWord)),
    word_search: readField(value, "word_search", readOption(readWordSearch)),
    crossword: readField(value, "crossword", readOption(readCrossword)),
    play_settings: readField(value, "play_settings", readPlaySettings),
    ...(bank === null ? {} : { assess_review: bank }),
  };
});
