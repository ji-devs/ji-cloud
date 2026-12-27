// A saved text on the board of a player, a preview or a thumbnail.
//
// Owns: render_sticker_text_raw of components/src/stickers/text/dom.rs:200-292.
// Consumers: stickers/sticker-raw.tsx, the video and embed players.
// No React is reachable from here (text-raw.test.tsx walks the imports): every player bundle has this file.
// Legacy behavior: components/src/stickers/text/dom.rs:260-268 (PB-Q-shared-board-518): the saved scale is not drawn, though hits count it.
// Cases: text-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Text as RawText, ThemeId } from "../../../../contract/index";
import { aabbNoRotationTransformPx } from "../../../../lib/math/bounds";
import { rotationMatrixString } from "../../../../lib/math/transform";
import { createMutable } from "../../../../lib/mutable";
import { resizeInfo, type Pair } from "../../../../lib/stage";
import { WysiwygOutputRenderer, type WysiwygOutputRendererHandle } from "../../text/wysiwyg-output-renderer";
import { px } from "../../transform/state";
import { linkAttrs, linkStyle } from "../link/link-attrs";
import { effectiveTransform, stickerLevel, type BaseRawRenderOptions } from "../render-options";
import { StickerAnimation } from "../sticker-animation";
import { StickerHidden } from "../sticker-hidden";
import { MeasuredText } from "./measured-text";

export interface TextRawRenderOptions {
  readonly base?: BaseRawRenderOptions | undefined;
  /** The shown text and the measuring one, each called once, when it is made. */
  readonly handle?: ((api: WysiwygOutputRendererHandle) => void) | undefined;
  readonly measurerHandle?: ((api: WysiwygOutputRendererHandle) => void) | undefined;
}

export interface StickerTextRawProps {
  /** This and `opts` are read once, but the option's transformOverride and mixin values are reactive. */
  text: RawText;
  themeId: ThemeId;
  opts?: TextRawRenderOptions | undefined;
}

const COORDS_IN_CENTER = true;

export function StickerTextRaw(props: StickerTextRawProps): JSX.Element {
  const base = (): BaseRawRenderOptions | undefined => props.opts?.base;
  const size = base()?.size ?? createMutable<Pair | null>(null);
  const place = () => aabbNoRotationTransformPx(COORDS_IN_CENTER, effectiveTransform(props.text.transform, base()), size.signal(), resizeInfo());
  return (
    <>
      <MeasuredText valueAsString={props.text.value} themeId={props.themeId} onSize={(measured) => size.set(measured)} handle={props.opts?.measurerHandle} />
      <div
        {...linkAttrs(props.text.link, base(), true)}
        data-testid="board.sticker"
        data-sticker="text"
        style={{
          "user-select": "none",
          position: "absolute",
          "z-index": stickerLevel(base()),
          transform: rotationMatrixString(effectiveTransform(props.text.transform, base())),
          left: px(place().x),
          top: px(place().y),
          ...linkStyle(props.text.link, base()),
        }}
      >
        <StickerHidden hidden={props.text.hidden}>
          <StickerAnimation animation={props.text.hover_animation}>
            <WysiwygOutputRenderer
              valueAsString={props.text.value}
              themeId={props.themeId}
              handle={props.opts?.handle}
              host={{
                "data-testid": "board.stickerText",
                ...base()?.mixin,
                // A learner who tries to drag a text that does not move must not select it.
                get style() {
                  return { "user-select": "none", ...base()?.mixin?.style } as const;
                },
              }}
            />
          </StickerAnimation>
        </StickerHidden>
      </div>
    </>
  );
}
