// Reads the tracing data that an editor's preview sends to the player.
//
// Owns: serde of shared/rust/src/domain/module/body/tracing.rs as serde-wasm-bindgen 0.3.1 reads it.
// Consumers: index.ts. Cases: raw-data.test.ts; the payload case module-player-raw:tracing.
import type { Attempts, Guide, ItemSource, LetterCase, Selection, TraceItem, TracingContent } from "../../../../contract/index";
import { TRACING_STEPS } from "../../../../lib/module-body/tracing";
import {
  rawDecoder,
  readAudio,
  readBool,
  readDesignBaseContent,
  readEditorState,
  readF64,
  readField,
  readImage,
  readList,
  readOneOf,
  readOption,
  readString,
  readU8,
  readUuid,
  readVariant,
  refuse,
  type Read,
} from "../../../shell/play/raw-data";

const readCase: Read<LetterCase> = readOneOf(["Upper", "Lower"]);
const readSet = readOneOf(["English", "HebrewPrint", "HebrewCursive", "Numbers", "Shapes"] as const);
/** The variants without content of an enum that has others. */
const isUnit = (name: string, content: unknown, unit: string): boolean => name === unit && (content ?? null) === null;

const readSource: Read<ItemSource> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "BuiltIn") return { BuiltIn: { set: readField(content, "set", readSet), case: readField(content, "case", readCase) } };
  if (name === "SharedAlphabet") return { SharedAlphabet: { id: readField(content, "id", readUuid), case: readField(content, "case", readCase) } };
  return isUnit(name, content, "Upload") ? "Upload" : refuse("BuiltIn, SharedAlphabet, Upload");
};

const readSelection: Read<Selection> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Range") return { Range: { from: readField(content, "from", readString), to: readField(content, "to", readString) } };
  if (isUnit(name, content, "One")) return "One";
  return isUnit(name, content, "Pick") ? "Pick" : refuse("One, Range, Pick");
};

const readAttempts: Read<Attempts> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Limited") return { Limited: readU8(content) };
  return isUnit(name, content, "Unlimited") ? "Unlimited" : refuse("Unlimited, Limited");
};

const readGuide: Read<Guide> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Image") return { Image: readImage(content) };
  return name === "Outline" ? { Outline: readString(content) } : refuse("Image, Outline");
};

const readItem: Read<TraceItem> = (value) => ({
  id: readField(value, "id", readUuid),
  label: readField(value, "label", readString),
  strokes: readField(value, "strokes", readList((stroke) => ({ path: readField(stroke, "path", readString) }))),
  lane_width: readField(value, "lane_width", readF64),
  guide: readField(value, "guide", readOption(readGuide)),
  audio: readField(value, "audio", readOption(readAudio)),
});

export const decodeRaw: ReturnType<typeof rawDecoder<TracingContent>> = rawDecoder((value) => ({
  base: readField(value, "base", readDesignBaseContent),
  editor_state: readField(value, "editor_state", readEditorState(TRACING_STEPS.list)),
  source: readField(value, "source", readSource),
  selection: readField(value, "selection", readSelection),
  items: readField(value, "items", readList(readItem)),
  play_settings: readField(value, "play_settings", (settings) => ({
    passing_score: readField(settings, "passing_score", readU8),
    strictness: readField(settings, "strictness", readOneOf(["Gentle", "Medium", "Strict"] as const)),
    attempts: readField(settings, "attempts", readAttempts),
    out_of_order: readField(settings, "out_of_order", readOneOf(["StopAndShowStart", "ContinueLosePoints"] as const)),
    show_start: readField(settings, "show_start", readBool),
    show_score: readField(settings, "show_score", readBool),
    student_picks_color: readField(settings, "student_picks_color", readBool),
    unlock_cursors: readField(settings, "unlock_cursors", readBool),
  })),
}));
