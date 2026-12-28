// Reads a slide of the legacy host.
//
// Owns: serde_json's reading of Slide, Design and Activity (shared/rust/src/domain/module/body/legacy/{slide,design,
// activity}.rs) into the contract's types. An Option that is absent or null is left out; a missing required field
// refuses the slide.
// External contract: {legacy host}/<game>/json/slides/<slide>.json, written by the migration of the TapTapSee games.
// Consumers: state.ts. Cases: slide.test.ts.
import { tryDecode, type Activity, type Animation, type HideToggle, type Hotspot, type LegacyDesignSticker, type Result, type Slide, type StickerKind, type VideoSource } from "../../../../contract/index";
import type { Matrix4 } from "../../../../lib/math/mat4";
import { readBool, readF64, readField, readItems, readList, readOneOf, readOption, readString, readTraceShape, readU32, readVariant, refuse, type Read } from "../../../shell/play/raw-data";

/** An Option field: `make` gives the field when it has a value. */
function given<T, F extends object>(value: unknown, key: string, read: Read<T>, make: (content: T) => F): Partial<F> {
  const content = readField(value, key, readOption(read));
  return content === null ? {} : make(content);
}

/** A tuple or an array with a fixed length: more items are refused too. */
function tuple(value: unknown, count: number): number[] {
  const items = readItems(value, count);
  return items.length === count ? items.map(readF64) : refuse(`an array of length ${count}`);
}

const pair: Read<[number, number]> = (value) => {
  const [x = 0, y = 0] = tuple(value, 2);
  return [x, y];
};

type MatrixValues = [...Matrix4];

const matrix: Read<MatrixValues> = (value) => {
  const [m0 = 0, m1 = 0, m2 = 0, m3 = 0, m4 = 0, m5 = 0, m6 = 0, m7 = 0, m8 = 0, m9 = 0, m10 = 0, m11 = 0, m12 = 0, m13 = 0, m14 = 0, m15 = 0] = tuple(value, 16);
  return [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12, m13, m14, m15];
};

/** Whether every tuple and list in `raw` has as many items as was read from it; the names of variants may differ. */
function hasSameLengths(read: unknown, raw: unknown): boolean {
  if (typeof read !== "object" || read === null || typeof raw !== "object" || raw === null) return true;
  const [ours, theirs]: unknown[][] = [Object.values(read), Object.values(raw)];
  return ours !== undefined && theirs !== undefined && ours.length === theirs.length && ours.every((item, at) => hasSameLengths(item, theirs[at]));
}

/** The reader of the editor's messages lets a longer tuple pass, which serde_json refuses. */
const shape: Read<Hotspot["shape"]> = (value) => {
  const read = readTraceShape(value);
  return hasSameLengths(read, value) ? read : refuse("a shape without further numbers");
};

const hotspot: Read<Hotspot> = (value) => ({
  shape: readField(value, "shape", shape),
  ...given(value, "transform_matrix", matrix, (transform_matrix) => ({ transform_matrix })),
});

const audioFilename = (value: unknown) => given(value, "audio_filename", readString, (audio_filename) => ({ audio_filename }));
const jumpIndex = (value: unknown) => given(value, "jump_index", readU32, (jump_index) => ({ jump_index }));

// ---------- the design ----------

const HIDE_TOGGLES: readonly HideToggle[] = ["once", "always"];

const animation: Read<Animation> = (value) => ({ once: readField(value, "once", readBool), tap: readField(value, "tap", readBool) });

const stickerKind: Read<StickerKind> = (value) => {
  const [name, content] = readVariant(value);
  // As a plain string, "text" is a text without its content.
  return name === "text" && typeof value === "object" ? { text: readOption(readString)(content) } : readOneOf(["background", "animation", "image"])(value);
};

const sticker: Read<LegacyDesignSticker> = (value) => ({
  filename: readField(value, "filename", readString),
  transform_matrix: readField(value, "transform_matrix", matrix),
  hide: readField(value, "hide", readBool),
  ...given(value, "hide_toggle", readOneOf(HIDE_TOGGLES), (hide_toggle) => ({ hide_toggle })),
  ...given(value, "animation", animation, (content) => ({ animation: content })),
  ...audioFilename(value),
  ...given(value, "override_size", pair, (override_size) => ({ override_size })),
  kind: readField(value, "kind", stickerKind),
});

// ---------- the activities ----------

const videoSource: Read<VideoSource> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "youtube") return { youtube: readString(content) };
  return name === "direct" ? { direct: readString(content) } : refuse("youtube, direct");
};

const activity: Read<Activity> = (value) => {
  const [name, content] = readVariant(value);
  const items = <T>(read: Read<T>): T[] => readField(content, "items", readList(read));
  const flag = (key: string): boolean => readField(content, key, readBool);
  // A setting that nothing uses may be left out.
  const unused = <T>(from: unknown, key: string, read: Read<T>, byDefault: T): T => readField(from, key, readOption(read)) ?? byDefault;
  switch (name) {
    case "ask_questions":
      return {
        ask_questions: {
          items: items((item) => ({
            question_filename: readField(item, "question_filename", readOption(readString)),
            answer_filename: readField(item, "answer_filename", readOption(readString)),
            wrong_filename: readField(item, "wrong_filename", readOption(readString)),
            hotspot: readField(item, "hotspot", hotspot),
          })),
        },
      };
    case "say_something":
      return {
        say_something: {
          advance_trigger: readField(content, "advance_trigger", readOneOf(["audio_end", "tap"])),
          ...audioFilename(content),
          ...given(content, "advance_index", readU32, (advance_index) => ({ advance_index })),
        },
      };
    case "soundboard":
      return {
        soundboard: {
          ...audioFilename(content),
          ...given(content, "bg_audio_filename", readString, (bg_audio_filename) => ({ bg_audio_filename })),
          ...given(content, "highlight_color", readString, (highlight_color) => ({ highlight_color })),
          one_at_a_time: unused(content, "one_at_a_time", readBool, false),
          show_hints: flag("show_hints"),
          items: items((item) => ({
            ...audioFilename(item),
            ...given(item, "text", readString, (text) => ({ text })),
            ...jumpIndex(item),
            hotspot: readField(item, "hotspot", hotspot),
          })),
        },
      };
    case "video":
      return {
        video: {
          ...given(content, "transform_matrix", matrix, (transform_matrix) => ({ transform_matrix })),
          src: readField(content, "src", videoSource),
          ...given(content, "range", pair, (range) => ({ range })),
        },
      };
    case "puzzle":
      return {
        puzzle: {
          ...audioFilename(content),
          ...jumpIndex(content),
          fly_back_to_origin: flag("fly_back_to_origin"),
          show_preview: flag("show_preview"),
          show_hints: unused(content, "show_hints", readBool, false),
          theme: unused<"regular" | "extrude">(content, "theme", readOneOf(["regular", "extrude"]), "regular"),
          items: items((item) => ({ ...audioFilename(item), hotspot: readField(item, "hotspot", hotspot) })),
        },
      };
    case "talk_type":
      return {
        talk_type: {
          ...audioFilename(content),
          ...jumpIndex(content),
          show_hints: flag("show_hints"),
          items: items((item) => ({
            ...given(item, "texts", readList(readString), (texts) => ({ texts })),
            ...audioFilename(item),
            answer_kind: unused<"text" | "audio">(item, "answer_kind", readOneOf(["text", "audio"]), "text"),
            ...given(item, "input_language", readString, (input_language) => ({ input_language })),
            hotspot: readField(item, "hotspot", hotspot),
          })),
        },
      };
    default:
      return refuse("an activity");
  }
};

const slide: Read<Slide> = (value) => ({
  image_full: readField(value, "image_full", readString),
  design: readField(value, "design", (design) => ({
    bgs: readField(design, "bgs", readList(readString)),
    stickers: readField(design, "stickers", readList(sticker)),
  })),
  ...given(value, "activity", activity, (content) => ({ activity: content })),
});

export function decodeSlide(value: unknown): Result<Slide, string> {
  return tryDecode({ decode: slide }, value, "0.6.5");
}
