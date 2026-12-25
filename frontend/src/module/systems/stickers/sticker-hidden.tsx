// A sticker of a player that a click hides or shows (sticker_hidden, components/src/stickers/dom.rs:399-435).
//
// Consumers: sprite/sprite-raw.tsx, text/text-raw.tsx.
// Legacy behavior: every click toggles, so a second one brings the sticker back or hides it again; a hidden sticker
// still takes the click, because only its content lets the pointer through
// (frontend/apps/crates/components/src/stickers/dom.rs:415, PB-Q-shared-board-505).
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
  const visible = createMutable("OnClick" in hidden);
  return (
    <AnimationsHide
      visible={visible.signal()}
      effect={SHOW_HIDE_ANIMATION_STR["OnClick" in hidden ? hidden.OnClick : hidden.UntilClick]}
      host={{ ref: onCapture("click", () => visible.update((shown) => !shown)) }}
    >
      {props.children}
    </AnimationsHide>
  );
}
