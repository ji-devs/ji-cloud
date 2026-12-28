// "Generate with AI" in the image picker: what is asked for, and the pictures made
// (components/src/image/search/generate/state.rs, shared/rust/src/domain/image/generate.rs).
//
// Owns: createImageGenerate, and the styles and shapes offered with their labels. Consumers: image-search's state, the
// actions and the view beside this file.
// Cases: actions.test.ts, image-generate.test.tsx.
import type { ImageGenerateResponse, ImageGenerationShape, ImageGenerationStyle } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { ImageMode } from "../image-select";

/** MAX_GENERATE_PROMPT_CHARS (domain/image/generate.rs:14). */
export const MAX_PROMPT_CHARS = 1000;
/** GENERATE_OPTION_COUNT (domain/image/generate.rs:16). */
export const OPTION_COUNT = 4;

/** ImageGenerationStyle::IMAGE and BACKGROUND (domain/image/generate.rs:56-71). */
export const STYLES: Readonly<Record<ImageMode, readonly ImageGenerationStyle[]>> = {
  image: ["cartoon", "illustration", "photo", "coloringPage", "clipArt"],
  background: ["cartoon", "illustration", "photo", "pattern", "watercolor"],
};
/** ImageGenerationShape::IMAGE: a background has only its own. */
export const IMAGE_SHAPES = ["square", "wide", "tall"] as const satisfies readonly ImageGenerationShape[];

export const STR_STYLE_LABELS: Readonly<Record<ImageGenerationStyle, string>> = {
  cartoon: "Cartoon",
  illustration: "Illustration",
  photo: "Photo",
  coloringPage: "Coloring page",
  clipArt: "Clip art",
  pattern: "Pattern",
  watercolor: "Watercolor",
};
export const STR_SHAPE_LABELS: Readonly<Record<ImageGenerationShape, string>> = {
  square: "Square",
  wide: "Wide",
  tall: "Tall",
  background: "16:9",
};

/** Closed: the picker shows its search. */
export type GenerateStep = "Closed" | "Describe" | "Drawing" | "Results";

export interface ImageGenerateState {
  readonly mode: ImageMode;
  readonly step: Mutable<GenerateStep>;
  readonly prompt: Mutable<string>;
  /** The search the prompt was last filled in from. */
  promptQuery: string;
  readonly style: Mutable<ImageGenerationStyle>;
  readonly shape: Mutable<ImageGenerationShape>;
  readonly transparent: Mutable<boolean>;
  /** The last pictures made, kept until one is used or others are made. */
  readonly made: Mutable<ImageGenerateResponse | null>;
  /** What the pictures were asked to be. */
  readonly summary: Mutable<string>;
  /** The position of the picked picture. */
  readonly picked: Mutable<number>;
  /** The picked picture is being saved. */
  readonly saving: Mutable<boolean>;
  readonly error: Mutable<string | null>;
  readonly loader: AsyncLoader;
}

export function createImageGenerate(isBackground: boolean): ImageGenerateState {
  return {
    mode: isBackground ? "background" : "image",
    step: createMutable<GenerateStep>("Closed"),
    prompt: createMutable(""),
    promptQuery: "",
    style: createMutable<ImageGenerationStyle>("cartoon"),
    shape: createMutable<ImageGenerationShape>(isBackground ? "background" : "square"),
    // A background fills the screen; an image is usually a sticker.
    transparent: createMutable(!isBackground),
    made: createMutable<ImageGenerateResponse | null>(null),
    summary: createMutable(""),
    picked: createMutable(0),
    saving: createMutable(false),
    error: createMutable<string | null>(null),
    loader: createAsyncLoader(),
  };
}
