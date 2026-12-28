// The two layers of a background, the first in place of the theme's picture, while a board is edited.
//
// Owns: components/src/backgrounds/state.rs. Consumers: ./actions.ts, ./backgrounds.tsx, the design kinds' bases and
// their background dialog. Cases: backgrounds.test.tsx.
import type { Background, Backgrounds as RawBackgrounds, ThemeId } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { BackgroundsCallbacks } from "./callbacks";
import { withImageKind } from "./image-props";

export interface Backgrounds {
  /** Read reactively. */
  readonly themeId: () => ThemeId;
  /** The colour or picture under the overlay. */
  readonly layer1: Mutable<Background | null>;
  /** The overlay. */
  readonly layer2: Mutable<Background | null>;
  readonly callbacks: BackgroundsCallbacks;
}

const withKind = (background: Background | null): Background | null =>
  background !== null && "Image" in background ? { Image: withImageKind(background.Image) } : background;

/** Backgrounds::from_raw. */
export function createBackgrounds(raw: RawBackgrounds, themeId: () => ThemeId, callbacks: BackgroundsCallbacks): Backgrounds {
  return { themeId, layer1: createMutable(withKind(raw.layer_1)), layer2: createMutable(withKind(raw.layer_2)), callbacks };
}

export function backgroundsToRaw(backgrounds: Backgrounds): RawBackgrounds {
  return { layer_1: backgrounds.layer1.get(), layer_2: backgrounds.layer2.get() };
}
