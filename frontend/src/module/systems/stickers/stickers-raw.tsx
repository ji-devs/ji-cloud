// The saved stickers of a board, lowest first, in a player, a preview or a thumbnail.
//
// Owns: render_stickers_raw and render_stickers_raw_mixin of components/src/stickers/dom.rs. No React is reachable from
// here. Consumers: every design kind's player. Cases: stickers-raw.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { GroupsDesignSticker, ThemeId } from "../../../contract/index";
import { emitted, routedMemo } from "../../../lib/routed";
import { checkStickersShown } from "./embed/shown-host";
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
}

export function StickersRaw(props: StickersRawProps): JSX.Element {
  // Legacy behavior: components/src/stickers/embed/dom.rs:540-541 (PB-Q-shared-board-508): one sticker that cannot be
  // shown is one crash, and no sticker of the list appears.
  const shown = routedMemo(() => {
    const { stickers } = props;
    checkStickersShown(stickers);
    return stickers;
  });
  return (
    <Show when={emitted(shown)}>
      {(stickers) => (
        <span>
          <For each={stickers()}>{(sticker) => <StickerRaw sticker={sticker} themeId={props.themeId} embedTags={props.embedTags} opts={{ mixin: props.mixin }} />}</For>
        </span>
      )}
    </Show>
  );
}
