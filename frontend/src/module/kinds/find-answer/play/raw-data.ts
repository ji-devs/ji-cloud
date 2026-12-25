// Reads the Find the Answer data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/find_answer.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:find-answer.
import type { FindAnswerContent, FindAnswerQuestion, QuestionField } from "../../../../contract/index";
import { FIND_ANSWER_MODES, FIND_ANSWER_STEPS } from "../../../../lib/module-body/find-answer";
import {
  rawDecoder,
  readAudio,
  readDesignBaseContent,
  readEditorState,
  readField,
  readList,
  readOneOf,
  readOption,
  readString,
  readTrace,
  readTransform,
  readU32,
  readVariant,
  refuse,
  type Read,
} from "../../../shell/play/raw-data";

const questionField: Read<QuestionField> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Text") return { Text: readU32(content) };
  if (name === "Dynamic") return { Dynamic: readOption(readTransform)(content) };
  return refuse("Text, Dynamic");
};

const question: Read<FindAnswerQuestion> = (value) => ({
  title: readField(value, "title", readString),
  question_text: readField(value, "question_text", readString),
  question_audio: readField(value, "question_audio", readOption(readAudio)),
  incorrect_audio: readField(value, "incorrect_audio", readOption(readAudio)),
  correct_audio: readField(value, "correct_audio", readOption(readAudio)),
  traces: readField(value, "traces", readList(readTrace)),
});

export const decodeRaw: ReturnType<typeof rawDecoder<FindAnswerContent>> = rawDecoder((value) => ({
  base: readField(value, "base", readDesignBaseContent),
  editor_state: readField(value, "editor_state", readEditorState(FIND_ANSWER_STEPS.list)),
  mode: readField(value, "mode", readOneOf(FIND_ANSWER_MODES.list)),
  questions: readField(value, "questions", readList(question)),
  question_field: readField(value, "question_field", questionField),
  play_settings: readField(value, "play_settings", (settings) => ({
    ordering: readField(settings, "ordering", readOneOf(["InOrder", "Randomize"] as const)),
    n_attempts: readField(settings, "n_attempts", readOption(readU32)),
    time_limit: readField(settings, "time_limit", readOption(readU32)),
  })),
}));
