// The readers a kind's PlayKind.decodeRaw is made of: the module data in the message the editor's preview sends.
//
// Owns: from_value of serde-wasm-bindgen 0.3.1 for the types every kind's ModuleData shares, and for the design group's
// (shared/rust/src/domain/module/body.rs, body/_groups/design.rs). A kind adds its own fields and wraps them in
// rawDecoder.
// The result has the API's form (None is null). Rules of that version: an absent key reads as undefined, so an Option
// becomes None and a missing required field, one with #[serde(default)] included, refuses the message.
// Legacy behavior: components/src/module/_common/play/entry/dom.rs:114 (PB-T032-001): a field the sender leaves out when it
// is empty (item_targets of Drag & Drop) makes the frame ignore the message.
// Consumers: module/kinds/*/play. Cases: raw-data.test.ts.
import {
  parseUuid,
  SwbDecodeError,
  tryDecode,
  type AfterLink,
  type Audio,
  type Background,
  type Backgrounds,
  type DesignBaseContent,
  type DoneAction,
  type Embed,
  type EmbedHost,
  type GroupsDesignSticker,
  type HoverAnimation,
  type Image,
  type ImageFileKind,
  type MediaLibrary,
  type ModuleAssistUi,
  type PathCommand,
  type Result,
  type ShowHideAnimation,
  type Sprite,
  type SpriteEffect,
  type StickerHidden,
  type StickerLink,
  type Text,
  type ThemeId,
  type Trace,
  type TraceKind,
  type TraceShape,
  type Transform,
} from "../../../contract/index";
import { THEME_IDS } from "../../../lib/themes";

export type Read<T> = (value: unknown) => T;

const U8_MAX = 0xff;
const U32_MAX = 0xffffffff;

// ---------- primitives ----------

/** Refuses the message. */
export function refuse(expected: string): never {
  throw new SwbDecodeError(`invalid type, expected ${expected}`);
}

/** A struct's field; an absent key reads as undefined. */
export function readField<T>(value: unknown, key: string, read: Read<T>): T {
  return typeof value === "object" && value !== null ? read(Reflect.get(value, key)) : refuse("a struct");
}

export function readOption<T>(read: Read<T>): Read<T | null> {
  return (value) => (value === undefined || value === null ? null : read(value));
}

/** Vec and HashSet: any iterable object. */
export function readList<T>(read: Read<T>): Read<T[]> {
  return (value) => {
    if (Array.isArray(value)) return value.map((item: unknown) => read(item));
    return value instanceof Set || value instanceof Map ? [...value].map((item: unknown) => read(item)) : refuse("a sequence");
  };
}

/** HashSet: a repeated item counts once. */
export function readSet<T>(read: Read<T>): Read<T[]> {
  const list = readList(read);
  return (value) => [...new Set(list(value))];
}

/** The items of a tuple; more items than the tuple has are ignored. */
export function readItems(value: unknown, count: number): readonly unknown[] {
  const items = readList((item) => item)(value);
  return items.length < count ? refuse(`a tuple of size ${count}`) : items;
}

/** An externally tagged enum value: its variant and content. A plain string is a variant without content. */
export function readVariant(value: unknown): readonly [string, unknown] {
  if (typeof value === "string") return [value, undefined];
  if (typeof value !== "object" || value === null) return refuse("an enum");
  const [entry, ...others] = Object.entries(value);
  return entry === undefined || others.length > 0 ? refuse("an enum") : entry;
}

/** An enum without contents; `aliases` are its #[serde(alias)] names. */
export function readOneOf<T extends string>(names: readonly T[], aliases: Readonly<Record<string, T>> = {}): Read<T> {
  return (value) => {
    const [name, content] = readVariant(value);
    const known = names.find((candidate) => candidate === name) ?? (Object.hasOwn(aliases, name) ? aliases[name] : undefined);
    return known !== undefined && (content ?? null) === null ? known : refuse(names.join(", "));
  };
}

export const readString: Read<string> = (value) => (typeof value === "string" ? value : refuse("a string"));
export const readBool: Read<boolean> = (value) => (typeof value === "boolean" ? value : refuse("a boolean"));
export const readUuid: Read<string> = (value) => parseUuid(readString(value));
export const readF64: Read<number> = (value) => (typeof value === "number" ? value : refuse("f64"));

function unsigned(max: number): Read<number> {
  // -0 is the integer 0.
  return (value) => (typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= max ? value + 0 : refuse("an unsigned integer"));
}
export const readU8: Read<number> = unsigned(U8_MAX);
/** u32 and usize, which has 32 bits in the wasm build. */
export const readU32: Read<number> = unsigned(U32_MAX);

/** PlayKind.decodeRaw of a kind whose ModuleData is `{ content: Option<Content> }`. */
export function rawDecoder<Content>(content: Read<Content>): (value: unknown) => Result<{ content: Content | null }, string> {
  const decode = (value: unknown) => ({ content: readField(value, "content", readOption(content)) });
  return (value) => tryDecode({ decode }, value, "0.3.1");
}

// ---------- the types every kind shares (body.rs) ----------

const LIBRARIES: readonly MediaLibrary[] = ["Global", "User", "Web"];
const IMAGE_KINDS: readonly ImageFileKind[] = ["png", "gif"];

export const readAudio: Read<Audio> = (value) => ({ id: readField(value, "id", readUuid), lib: readField(value, "lib", readOneOf(LIBRARIES)) });

export const readImage: Read<Image> = (value) => ({
  id: readField(value, "id", readUuid),
  lib: readField(value, "lib", readOneOf(LIBRARIES)),
  kind: readField(value, "kind", readOneOf(IMAGE_KINDS)),
});

export const readModuleAssist: Read<ModuleAssistUi> = (value) => ({
  text: readField(value, "text", readOption(readString)),
  audio: readField(value, "audio", readOption(readAudio)),
  always_show: readField(value, "always_show", readBool),
});

export const readBackground: Read<Background> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Image") return { Image: readImage(content) };
  if (name !== "Color") return refuse("Color, Image");
  return {
    Color: readOption((color) => ({
      r: readField(color, "r", readU8),
      g: readField(color, "g", readU8),
      b: readField(color, "b", readU8),
      a: readField(color, "a", readU8),
    }))(content),
  };
};

export const readThemeId: Read<ThemeId> = readOneOf(THEME_IDS);

/** EditorState<Step>, given the names of the kind's steps. */
export function readEditorState<Step extends string>(steps: readonly Step[]): Read<{ step: Step; steps_completed: Step[] }> {
  const step = readOneOf(steps);
  return (value) => ({ step: readField(value, "step", step), steps_completed: readField(value, "steps_completed", readSet(step)) });
}

function vec3(value: unknown): [number, number, number] {
  const [x, y, z] = readItems(value, 3);
  return [readF64(x), readF64(y), readF64(z)];
}

function vec4(value: unknown): [number, number, number, number] {
  const [x, y, z, w] = readItems(value, 4);
  return [readF64(x), readF64(y), readF64(z), readF64(w)];
}

export const readTransform: Read<Transform> = (value) => ({
  translation: readField(value, "translation", vec3),
  rotation: readField(value, "rotation", vec4),
  scale: readField(value, "scale", vec3),
  origin: readField(value, "origin", vec3),
});

// ---------- the design group (body/_groups/design.rs) ----------

const HOVER_ANIMATIONS: readonly HoverAnimation[] = ["Grow", "Tilt", "Buzz"];
const SHOW_HIDE_ANIMATIONS: readonly ShowHideAnimation[] = ["Appear", "FadeInTop", "FadeInBottom", "FadeInLeft", "FadeInRight"];
const SPRITE_EFFECTS: readonly SpriteEffect[] = ["remove_white"];
const DONE_ACTIONS: readonly DoneAction[] = ["Loop", "Next"];
const TRACE_KINDS: readonly TraceKind[] = ["Wrong", "Correct", "Regular"];
const TRACE_KIND_ALIASES = { wrong: "Wrong", correct: "Correct", regular: "Regular" } as const;

const stickerHidden: Read<StickerHidden> = (value) => {
  const [name, content] = readVariant(value);
  const animation = readOneOf(SHOW_HIDE_ANIMATIONS);
  if (name === "OnClick") return { OnClick: animation(content) };
  return name === "UntilClick" ? { UntilClick: animation(content) } : refuse("OnClick, UntilClick");
};

const stickerLink: Read<StickerLink> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Module") return { Module: readUuid(content) };
  return name === "Finish" ? "Finish" : refuse("Module, Finish");
};

/** An optional field of the API's form: absent, never null. */
function optional<K extends string, T>(value: unknown, key: K, read: Read<T>): { [key in K]?: T } {
  const content = readField(value, key, readOption(read));
  const found: { [key in K]?: T } = {};
  if (content !== null) found[key] = content;
  return found;
}

/** What a page's play settings say about the modules that its links open. */
export const readAfterLink = (value: unknown): { after_link?: AfterLink } => optional(value, "after_link", readOneOf(["Return", "CarryOn"] as const));

const sprite: Read<Sprite> = (value) => ({
  image: readField(value, "image", readImage),
  transform: readField(value, "transform", readTransform),
  effects: readField(value, "effects", readList(readOneOf(SPRITE_EFFECTS))),
  flip_horizontal: readField(value, "flip_horizontal", readBool),
  flip_vertical: readField(value, "flip_vertical", readBool),
  hover_animation: readField(value, "hover_animation", readOption(readOneOf(HOVER_ANIMATIONS))),
  hidden: readField(value, "hidden", readOption(stickerHidden)),
  ...optional(value, "link", stickerLink),
  ...optional(value, "audio", readAudio),
});

const text: Read<Text> = (value) => ({
  value: readField(value, "value", readString),
  transform: readField(value, "transform", readTransform),
  hover_animation: readField(value, "hover_animation", readOption(readOneOf(HOVER_ANIMATIONS))),
  hidden: readField(value, "hidden", readOption(stickerHidden)),
  ...optional(value, "link", stickerLink),
  ...optional(value, "audio", readAudio),
});

/** YoutubeEmbed and VimeoEmbed have the same fields. */
const videoHost = (value: unknown) => ({
  url: readField(value, "url", readString),
  start_at: readField(value, "start_at", readOption(readU32)),
  end_at: readField(value, "end_at", readOption(readU32)),
  captions: readField(value, "captions", readBool),
  muted: readField(value, "muted", readBool),
  autoplay: readField(value, "autoplay", readBool),
  done_action: readField(value, "done_action", readOption(readOneOf(DONE_ACTIONS))),
});

const urlHost = (value: unknown) => ({ url: readField(value, "url", readString) });

const embedHost: Read<EmbedHost> = (value) => {
  const [name, content] = readVariant(value);
  switch (name) {
    case "Youtube":
    case "youtube":
      return { Youtube: videoHost(content) };
    case "Vimeo":
      return { Vimeo: videoHost(content) };
    case "GoogleDoc":
      return { GoogleDoc: urlHost(content) };
    case "GoogleForm":
      return { GoogleForm: urlHost(content) };
    case "GoogleSheet":
      return { GoogleSheet: urlHost(content) };
    case "GoogleSlide":
      return { GoogleSlide: urlHost(content) };
    case "Edpuzzle":
      return { Edpuzzle: urlHost(content) };
    case "Puzzel":
      return { Puzzel: urlHost(content) };
    case "Quizlet":
      return { Quizlet: urlHost(content) };
    case "Thinglink":
      return { Thinglink: urlHost(content) };
    case "Sutori":
      return { Sutori: urlHost(content) };
    default:
      return refuse("an embed host");
  }
};

const embed: Read<Embed> = (value) => ({ host: readField(value, "host", embedHost), transform: readField(value, "transform", readTransform) });

export const readSticker: Read<GroupsDesignSticker> = (value) => {
  const [name, content] = readVariant(value);
  if (name === "Sprite" || name === "sprite") return { Sprite: sprite(content) };
  if (name === "Text" || name === "text") return { Text: text(content) };
  return name === "Embed" || name === "embed" ? { Embed: embed(content) } : refuse("Sprite, Text, Embed");
};

export const readBackgrounds: Read<Backgrounds> = (value) => ({
  layer_1: readField(value, "layer_1", readOption(readBackground)),
  layer_2: readField(value, "layer_2", readOption(readBackground)),
});

const pair: Read<[number, number]> = (value) => {
  const [x, y] = readItems(value, 2);
  return [readF64(x), readF64(y)];
};

const pathCommand: Read<PathCommand> = (value) => {
  const [name, content] = readVariant(value);
  switch (name) {
    case "ClosePath":
      return (content ?? null) === null ? "ClosePath" : refuse("unit");
    case "MoveTo":
      return { MoveTo: pair(content) };
    case "LineTo":
      return { LineTo: pair(content) };
    case "HorizontalLineTo":
      return { HorizontalLineTo: readF64(content) };
    case "VerticalLineTo":
      return { VerticalLineTo: readF64(content) };
    case "CurveTo": {
      const [x1, y1, x2, y2, x, y] = readItems(content, 6);
      return { CurveTo: [readF64(x1), readF64(y1), readF64(x2), readF64(y2), readF64(x), readF64(y)] };
    }
    case "SmoothCurveTo":
      return { SmoothCurveTo: vec4(content) };
    case "QuadCurveTo":
      return { QuadCurveTo: vec4(content) };
    case "SmoothQuadCurveTo":
      return { SmoothQuadCurveTo: pair(content) };
    case "ArcTo": {
      const [rx, ry, angle, large, sweep, x, y] = readItems(content, 7);
      return { ArcTo: [readF64(rx), readF64(ry), readF64(angle), readF64(large), readF64(sweep), readF64(x), readF64(y)] };
    }
    default:
      return refuse("a path command");
  }
};

export const readTraceShape: Read<TraceShape> = (value) => {
  const [name, content] = readVariant(value);
  switch (name) {
    case "Rect":
    case "rect":
      return { Rect: pair(content) };
    case "Ellipse":
    case "ellipse":
      return { Ellipse: pair(content) };
    case "Path":
    case "path":
      return { Path: readList(pair)(content) };
    case "PathCommands":
    case "pathCommands":
      return {
        PathCommands: readList((item): [PathCommand, boolean] => {
          const [command, absolute] = readItems(item, 2);
          return [pathCommand(command), readBool(absolute)];
        })(content),
      };
    default:
      return refuse("Rect, Ellipse, Path, PathCommands");
  }
};

export const readTrace: Read<Trace> = (value) => ({
  transform: readField(value, "transform", readTransform),
  shape: readField(value, "shape", readTraceShape),
  kind: readField(value, "kind", readOneOf(TRACE_KINDS, TRACE_KIND_ALIASES)),
  audio: readField(value, "audio", readOption(readAudio)),
  text: readField(value, "text", readOption(readString)),
});

/** BaseContent of the design group. */
export const readDesignBaseContent: Read<DesignBaseContent> = (value) => ({
  instructions: readField(value, "instructions", readModuleAssist),
  feedback: readField(value, "feedback", readModuleAssist),
  theme: readField(value, "theme", readThemeId),
  backgrounds: readField(value, "backgrounds", readBackgrounds),
  stickers: readField(value, "stickers", readList(readSticker)),
});
