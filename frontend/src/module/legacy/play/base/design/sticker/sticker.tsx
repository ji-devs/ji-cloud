// Draws a sticker by its kind (entry/module/legacy/play/src/base/design/sticker/dom.rs). Consumers: ../design.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { AnimationSticker } from "./animation/animation";
import { ImageSticker } from "./image/image";
import type { Sticker } from "./state";

export function StickerView(props: { readonly sticker: Sticker }): JSX.Element {
  const sticker = untrack(() => props.sticker);
  return sticker.kind === "image" ? <ImageSticker player={sticker.player} /> : <AnimationSticker player={sticker.player} />;
}
