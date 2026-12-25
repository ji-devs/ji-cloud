// The hover effect of a sticker in a player (sticker_animation, components/src/stickers/dom.rs:379-397).
// Consumers: sprite/sprite-raw.tsx, text/text-raw.tsx. Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import type { HoverAnimation } from "../../../contract/index";
import { HOVER_ANIMATION_STR } from "../../../lib/module-body/body";
import { AnimationsHover } from "../../../ui/animations-hover/animations-hover";

export interface StickerAnimationProps {
  animation: HoverAnimation | null;
  /** BaseRawRenderOptions.effects. Read once. */
  effects?: boolean | undefined;
  children?: JSX.Element;
}

export function StickerAnimation(props: StickerAnimationProps): JSX.Element {
  if (props.effects === false) return <span>{props.children}</span>;
  return <AnimationsHover effect={props.animation === null ? undefined : HOVER_ANIMATION_STR[props.animation]}>{props.children}</AnimationsHover>;
}
