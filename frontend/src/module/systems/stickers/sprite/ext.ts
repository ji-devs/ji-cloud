// A new picture sticker (components/src/stickers/sprite/ext.rs). Consumers: stickers/actions.ts.
import type { Image, Sprite } from "../../../../contract/index";
import { identityTransform } from "../../../../lib/module-body/body";

/** SpriteExt::new: in the middle, as large as the picture. */
export function newSprite(image: Image): Sprite {
  return { image, transform: identityTransform(), effects: [], flip_horizontal: false, flip_vertical: false, hover_animation: null, hidden: null };
}
