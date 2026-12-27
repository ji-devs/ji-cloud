// A picture sticker on the board of an editor, with the transform box and the menu while it is selected.
//
// Owns: render_sticker_sprite of components/src/stickers/sprite/dom.rs:41-108. The picture and the box are siblings that
// follow the same transform. Consumers: stickers/stickers.tsx.
// Cases: sprite.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { sizeHeightCenterRem, sizeWidthCenterRem } from "../../../../lib/math/bounds";
import { denormalizeMatrixString } from "../../../../lib/math/transform";
import { emitted, routedMemo } from "../../../../lib/routed";
import { resizeInfo } from "../../../../lib/stage";
import { Transform } from "../../transform/transform";
import { selectIndex } from "../actions";
import { LinkBadge } from "../link/link-badge";
import type { BaseRenderOptions } from "../render-options";
import { selectedEmission, type Stickers } from "../state";
import { followEffects } from "./actions";
import { SpriteMenu } from "./menu/menu";
import { flipTransform, heightRem, widthRem, type SpriteSticker } from "./state";

export interface StickerSpriteProps<T> {
  /** Everything here but `index` is read once. */
  stickers: Stickers<T>;
  /** The sticker's place in the list. */
  index: () => number | null;
  sprite: SpriteSticker;
  opts?: { readonly base: BaseRenderOptions } | undefined;
}

export function StickerSprite<T>(props: StickerSpriteProps<T>): JSX.Element {
  const { stickers, index, sprite } = props;
  const animations = props.opts?.base.animations ?? false;
  const links = props.opts?.base.links ?? null;
  const size = sprite.transform.size.signal;
  followEffects(sprite);
  const selected = routedMemo(() => selectedEmission(stickers, index));
  const select = (): void => {
    const at = index();
    if (at !== null) selectIndex(stickers, at);
  };
  return (
    <span>
      <span
        data-testid="board.sticker"
        data-sticker="sprite"
        style={{
          cursor: "pointer",
          width: widthRem(size()),
          height: heightRem(size()),
          transform: denormalizeMatrixString(sprite.transform.transform.signal(), resizeInfo()),
          // The coordinates start in the middle of the stage, whatever the screen's size.
          top: sizeHeightCenterRem(size(), resizeInfo()),
          left: sizeWidthCenterRem(size(), resizeInfo()),
          display: "block",
          position: "absolute",
        }}
      >
        <Show when={sprite.src.signal()} keyed>
          {(src) => (
            <img
              data-testid="board.stickerImage"
              src={src}
              style={{
                display: "block",
                position: "relative",
                width: widthRem(size()),
                height: heightRem(size()),
                transform: flipTransform(sprite.flipHorizontal.signal(), sprite.flipVertical.signal()),
              }}
              ref={onCapture("click", select)}
            />
          )}
        </Show>
      </span>
      {links === null ? undefined : <LinkBadge links={links} link={sprite.link.signal()} audio={sprite.audio.signal()} transform={sprite.transform} />}
      <Show when={emitted(selected)} keyed>
        {(_emission) => (
          <Transform
            state={sprite.transform}
            resizeLevel="full"
            menu={() => <SpriteMenu stickers={stickers} index={index} sprite={sprite} animations={animations} links={links} />}
          />
        )}
      </Show>
    </span>
  );
}
