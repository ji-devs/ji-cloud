// A sticker of a slide: a picture or a text, or a GIF that plays (entry/module/legacy/play/src/base/design/sticker/state.rs).
// Consumers: ../design.tsx, sticker.tsx. Cases: image/image.test.tsx, animation/animation.test.tsx.
import type { LegacyDesignSticker } from "../../../../../../contract/index";
import type { Base } from "../../state";
import { createAnimationPlayer, type AnimationPlayer } from "./animation/state";
import { createImagePlayer, type ImagePlayer } from "./image/state";

export type Sticker = { readonly kind: "image"; readonly player: ImagePlayer } | { readonly kind: "animation"; readonly player: AnimationPlayer };

export function createSticker(base: Base, raw: LegacyDesignSticker): Sticker {
  return raw.animation === undefined ? { kind: "image", player: createImagePlayer(base, raw) } : { kind: "animation", player: createAnimationPlayer(base, raw, raw.animation) };
}
