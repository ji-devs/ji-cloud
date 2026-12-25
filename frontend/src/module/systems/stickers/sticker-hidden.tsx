// A sticker of a player that a click hides or shows (sticker_hidden, components/src/stickers/dom.rs:399-435).
//
// Consumers: sprite/sprite-raw.tsx, text/text-raw.tsx.
// Only the first click does something: a sticker that is gone stays gone, and one that appeared stays.
// Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import type { StickerHidden as Hidden } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { SHOW_HIDE_ANIMATION_STR } from "../../../lib/module-body/body";
import { createMutable } from "../../../lib/mutable";
import { AnimationsHide } from "../../../ui/animations-hide/animations-hide";

export interface StickerHiddenProps {
  /** Read once. */
  hidden: Hidden | null;
  /** BaseRawRenderOptions.effects. Read once. */
  effects?: boolean | undefined;
  children?: JSX.Element;
}

export function StickerHidden(props: StickerHiddenProps): JSX.Element {
  const { hidden, effects } = props;
  if (effects === false) return <span>{props.children}</span>;
  if (hidden === null) return <AnimationsHide>{props.children}</AnimationsHide>;
  const isShownFirst = "OnClick" in hidden;
  const visible = createMutable(isShownFirst);
  return (
    <AnimationsHide
      visible={visible.signal()}
      effect={SHOW_HIDE_ANIMATION_STR["OnClick" in hidden ? hidden.OnClick : hidden.UntilClick]}
      host={{ ref: onCapture("click", () => visible.setNeq(!isShownFirst)) }}
    >
      {props.children}
    </AnimationsHide>
  );
}
