// A picture sticker while it is edited.
//
// Owns: components/src/stickers/sprite/state.rs. Consumers: stickers/state.ts, ./sprite.tsx, ./sprite-raw.tsx.
// Cases: sprite.test.tsx.
import { rustNumberDisplay, type Audio, type HoverAnimation, type Image, type Sprite, type SpriteEffect, type StickerHidden, type StickerLink, type Transform } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { Pair } from "../../../../lib/stage";
import { createTransformState, type TransformState } from "../../transform/state";

export interface SpriteSticker {
  readonly image: Mutable<Image>;
  readonly transform: TransformState;
  /** The URL to show, made from the picture and its effects; null until it is loaded. */
  readonly src: Mutable<string | null>;
  readonly effects: Mutable<readonly SpriteEffect[]>;
  readonly flipHorizontal: Mutable<boolean>;
  readonly flipVertical: Mutable<boolean>;
  readonly hoverAnimation: Mutable<HoverAnimation | null>;
  readonly hidden: Mutable<StickerHidden | null>;
  /** Where a click takes the student. */
  readonly link: Mutable<StickerLink | undefined>;
  /** Heard on a click. */
  readonly audio: Mutable<Audio | undefined>;
}

export function createSpriteSticker(raw: Sprite, onTransformFinished?: (transform: Transform) => void): SpriteSticker {
  return {
    image: createMutable(raw.image),
    transform: createTransformState(raw.transform, null, true, { onActionFinished: onTransformFinished }),
    src: createMutable<string | null>(null),
    effects: createMutable<readonly SpriteEffect[]>(raw.effects),
    flipHorizontal: createMutable(raw.flip_horizontal),
    flipVertical: createMutable(raw.flip_vertical),
    hoverAnimation: createMutable(raw.hover_animation),
    hidden: createMutable(raw.hidden),
    link: createMutable(raw.link),
    audio: createMutable(raw.audio),
  };
}

export function spriteStickerToRaw(sprite: SpriteSticker): Sprite {
  const link = sprite.link.get();
  const audio = sprite.audio.get();
  return {
    image: sprite.image.get(),
    transform: sprite.transform.transform.get(),
    effects: [...sprite.effects.get()],
    flip_horizontal: sprite.flipHorizontal.get(),
    flip_vertical: sprite.flipVertical.get(),
    hover_animation: sprite.hoverAnimation.get(),
    hidden: sprite.hidden.get(),
    ...(link === undefined ? {} : { link }),
    ...(audio === undefined ? {} : { audio }),
  };
}

/** width_signal: the CSS width of a sticker's native size. */
export function widthRem(size: Pair | null): string {
  return size === null ? "0" : `${rustNumberDisplay(size[0])}rem`;
}

/** height_signal. */
export function heightRem(size: Pair | null): string {
  return size === null ? "0" : `${rustNumberDisplay(size[1])}rem`;
}

/** inner_transform_signal: the picture's own flips, inside the sticker's transform. */
export function flipTransform(horizontal: boolean, vertical: boolean): string {
  return `scaleX(${horizontal ? -1 : 1}) scaleY(${vertical ? -1 : 1})`;
}
