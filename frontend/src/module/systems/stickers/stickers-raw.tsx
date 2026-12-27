// The saved stickers of a board, lowest first, in a player, a preview or a thumbnail.
//
// Owns: render_stickers_raw and render_stickers_raw_mixin of components/src/stickers/dom.rs. No React is reachable from
// here. Consumers: every design kind's player. Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { GroupsDesignSticker, StickerLink, ThemeId } from "../../../contract/index";
import type { EmbedTags } from "./embed/tags";
import type { StickerMixin } from "./render-options";
import { StickerRaw } from "./sticker-raw";

export { StickerRaw } from "./sticker-raw";

export interface StickersRawProps {
  stickers: readonly GroupsDesignSticker[];
  themeId: ThemeId;
  /** What the kind can draw of a YouTube embed. Read once. */
  embedTags: EmbedTags;
  /** Put on every sticker. */
  mixin?: StickerMixin | undefined;
  /** The student clicked a sticker with a link. Without it, links do nothing. Read once. */
  onFollowLink?: ((link: StickerLink) => void) | undefined;
}

export function StickersRaw(props: StickersRawProps): JSX.Element {
  return (
    <span>
      <For each={props.stickers}>{(sticker) => <StickerRaw sticker={sticker} themeId={props.themeId} embedTags={props.embedTags} opts={{ mixin: props.mixin, onFollowLink: props.onFollowLink }} />}</For>
    </span>
  );
}
