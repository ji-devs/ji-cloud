// One saved sticker, in a player, a preview or a thumbnail.
//
// Owns: render_sticker_raw of components/src/stickers/dom.rs. No React is reachable from here (stickers-raw.test.tsx
// walks the imports). Consumers: ./stickers-raw.tsx, Drag & Drop.
import type { JSX } from "@solidjs/web";
import type { GroupsDesignSticker, ThemeId } from "../../../contract/index";
import { StickerEmbedRaw } from "./embed/embed-raw";
import type { EmbedTags } from "./embed/tags";
import { withCurrentTags } from "./legacy-tags";
import type { BaseRawRenderOptions } from "./render-options";
import { StickerSpriteRaw } from "./sprite/sprite-raw";
import { StickerTextRaw } from "./text/text-raw";

export interface StickerRawOptions extends BaseRawRenderOptions {
  /** EmbedRawRenderOptions.canAutoplay. */
  readonly canAutoplay?: (() => boolean) | undefined;
  /** A YouTube video reached its end. */
  readonly onEnded?: (() => void) | undefined;
}

export interface StickerRawProps {
  /** Everything here is read once. */
  sticker: GroupsDesignSticker;
  themeId: ThemeId;
  /** What the kind can draw of a YouTube embed. */
  embedTags: EmbedTags;
  opts?: StickerRawOptions | undefined;
}

export function StickerRaw(props: StickerRawProps): JSX.Element {
  const { themeId, embedTags, opts } = props;
  const sticker = withCurrentTags(props.sticker);
  if ("Sprite" in sticker) return <StickerSpriteRaw sprite={sticker.Sprite} opts={opts} />;
  if ("Text" in sticker) return <StickerTextRaw text={sticker.Text} themeId={themeId} opts={{ base: opts }} />;
  return <StickerEmbedRaw embed={sticker.Embed} embedTags={embedTags} opts={{ base: opts, canAutoplay: opts?.canAutoplay, onEnded: opts?.onEnded }} />;
}
