// Talking Poster: a picture with words, a recording, or both
// (frontend/apps/crates/entry/kids/src/kidzone/studio/poster.rs).
//
// Consumers: editor.ts, poster-view.tsx. Cases: poster.test.tsx.
import { bodyToBodyByKind, posterBody, rustNumberDisplay, type Body, type GroupsDesignSticker, type Image, type PosterModuleData } from "../../../../contract/index";
import { rethrowIfCrash } from "../../../../lib/crash";
import { identityTransform } from "../../../../lib/module-body/body";
import { textFromValue } from "../../../../lib/module-body/design";
import { posterBodyExt } from "../../../../lib/module-body/poster";
import { trimText } from "../../../../lib/module-body/word-puzzles/domain";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { EditorBase } from "../editor-base";
import { pictureLayer, readPicture } from "../scene/geometry";
import { createVoice, isRecorded, type Voice } from "../voice/state";

const STR_NEED = "Choose a picture. Then add words or a recording.";
const STR_NEED_YOUNG = "Choose a picture. Then record what it says.";

/** How far below the middle the words are, as a part of the height (poster.rs:32) */
const WORDS_DOWN = 0.36;

export interface PosterEditor extends EditorBase {
  readonly type: "Poster";
  readonly picture: Mutable<Image | null>;
  readonly words: Mutable<string>;
  readonly voice: Voice;
}

/** Roughly how wide a letter is, compared with its height (poster.rs:43-52) */
function letterWidth(letter: string): number {
  if ("mwMW".includes(letter)) return 1;
  return /^\p{Uppercase}$/u.test(letter) ? 0.8 : 0.62;
}

/** The size for these words to fit on one line, out of a width of 1920. */
export function fontSize(words: string): number {
  const width = [...words].reduce((sum, letter) => sum + letterWidth(letter), 0);
  return Math.min(1700 / Math.max(width, 1), 110);
}

function withPoster(firstPicture: Image | null, firstWords: string, voice: Voice): PosterEditor {
  const picture = createMutable(firstPicture);
  const words = createMutable(firstWords);
  return {
    type: "Poster",
    picture,
    words,
    voice,
    isReady: () => {
      const hasWords = trimText(words.signal()) !== "";
      const recorded = isRecorded(voice);
      return picture.signal() !== null && (hasWords || recorded);
    },
    need: (young) => (young ? STR_NEED_YOUNG : STR_NEED),
    write: (_kind, saved) => {
      const data = savedPoster(saved);
      const { content } = data;
      if (content === null) return undefined;
      content.base.backgrounds.layer_1 = pictureLayer(picture.get());
      content.base.stickers = stickersOf(trimText(words.get()));
      content.audio = voice.audio.get();
      return posterBody(data);
    },
  };
}

export function newPoster(): PosterEditor {
  return withPoster(null, "", createVoice(null));
}

export function openPoster({ content }: PosterModuleData): PosterEditor | undefined {
  if (content === null) return undefined;
  const { backgrounds, stickers } = content.base;
  let words: string | undefined;
  for (const sticker of stickers) {
    if ("Text" in sticker) words ??= richTextWords(sticker.Text.value);
  }
  return withPoster(readPicture(backgrounds), words ?? "", createVoice(content.audio));
}

function savedPoster(saved: Body | null): PosterModuleData {
  const value = saved === null ? undefined : bodyToBodyByKind(saved);
  if (value?.kind === "Poster" && value.data.content !== null) return structuredClone(value.data);
  return posterBodyExt.newWithModeAndTheme("Poster", "Jigzi");
}

/** External contract: the text editor's saved JSON, byte for byte as serde_json writes it: keys in order, floats with a point. */
function textValue(words: string): string {
  const size = rustNumberDisplay(fontSize(words));
  const float = size.includes(".") ? size : `${size}.0`;
  return `{"boxColor":"#ffffffe6","content":[{"children":[{"color":"#1b2250","element":"H1","fontSize":${float},"text":${JSON.stringify(words)}}]}],"version":"0.1.0"}`;
}

function stickersOf(words: string): GroupsDesignSticker[] {
  if (words === "") return [];
  return [{ Text: { ...textFromValue(textValue(words)), transform: { ...identityTransform(), translation: [0, WORDS_DOWN, 0] } } }];
}

/**
 * extract_rich_text (shared/rust/src/domain/module/body/search_text.rs:30-57): the text of each paragraph, with a space
 * between them; undefined when the value is not the text editor's.
 */
export function richTextWords(value: string): string | undefined {
  const content = field(parse(value), "content");
  if (!Array.isArray(content)) return undefined;
  return content
    .map(leaves)
    .filter((text) => trimText(text) !== "")
    .join(" ");
}

function parse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

function field(node: unknown, name: string): unknown {
  return typeof node === "object" && node !== null && !Array.isArray(node) ? Reflect.get(node, name) : undefined;
}

function leaves(node: unknown): string {
  const text = field(node, "text");
  const children = field(node, "children");
  return (typeof text === "string" ? text : "") + (Array.isArray(children) ? children.map(leaves).join("") : "");
}
