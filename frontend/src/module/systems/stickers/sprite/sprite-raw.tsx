// A saved picture sticker, in a player, a preview or a thumbnail.
//
// Owns: render_sticker_sprite_raw of components/src/stickers/sprite/dom.rs:110-188. The sticker is not redrawn when the
// data changes: the caller makes a new one. Consumers: stickers/sticker-raw.tsx.
// Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Sprite } from "../../../../contract/index";
import { handleCrash } from "../../../../lib/crash";
import { sizeHeightCenterRem, sizeWidthCenterRem } from "../../../../lib/math/bounds";
import { denormalizeMatrixString } from "../../../../lib/math/transform";
import { createMutable } from "../../../../lib/mutable";
import { routedOnCleanup } from "../../../../lib/routed";
import { resizeInfo, type Pair } from "../../../../lib/stage";
import { linkAttrs, linkStyle } from "../link/link-attrs";
import { effectiveTransform, stickerLevel, type BaseRawRenderOptions } from "../render-options";
import { StickerAnimation } from "../sticker-animation";
import { StickerHidden } from "../sticker-hidden";
import { loadAndRender } from "./actions";
import { flipTransform, heightRem, widthRem } from "./state";

export interface StickerSpriteRawProps {
  /** This and `opts` are read once; the option's transformOverride and mixin style are reactive. */
  sprite: Sprite;
  opts?: BaseRawRenderOptions | undefined;
}

export function StickerSpriteRaw(props: StickerSpriteRawProps): JSX.Element {
  const { sprite, opts } = props;
  const size = opts?.size ?? createMutable<Pair | null>(null);
  const src = createMutable<string | null>(null);
  let isRemoved = false;
  routedOnCleanup(() => {
    isRemoved = true;
  });
  const show = async (): Promise<void> => {
    const rendered = await loadAndRender(sprite.image, sprite.effects);
    if (isRemoved) return;
    // A picture that does not load just never appears.
    if (rendered === null) {
      opts?.onLoadFailed?.();
      return;
    }
    size.set(rendered.size);
    src.set(rendered.src);
  };
  void show().then(undefined, handleCrash);
  return (
    <span
      {...opts?.mixin}
      {...linkAttrs(sprite.link, opts, false)}
      data-testid="board.sticker"
      data-sticker="sprite"
      style={{
        "user-select": "none",
        width: widthRem(size.signal()),
        height: heightRem(size.signal()),
        top: sizeHeightCenterRem(size.signal(), resizeInfo()),
        left: sizeWidthCenterRem(size.signal(), resizeInfo()),
        transform: denormalizeMatrixString(effectiveTransform(sprite.transform, opts), resizeInfo()),
        display: "block",
        position: "absolute",
        "z-index": stickerLevel(opts),
        ...linkStyle(sprite.link, opts),
        ...opts?.mixin?.style,
      }}
    >
      <StickerHidden hidden={sprite.hidden}>
        <StickerAnimation animation={sprite.hover_animation}>
          <Show when={src.signal()} keyed>
            {(url) => (
              <img
                data-testid="board.stickerImage"
                src={url}
                style={{
                  // A learner who tries to drag a picture that does not move must not select it.
                  "user-select": "none",
                  "pointer-events": "none",
                  display: "block",
                  position: "relative",
                  width: widthRem(size.signal()),
                  height: heightRem(size.signal()),
                  transform: flipTransform(sprite.flip_horizontal, sprite.flip_vertical),
                }}
              />
            )}
          </Show>
        </StickerAnimation>
      </StickerHidden>
    </span>
  );
}
