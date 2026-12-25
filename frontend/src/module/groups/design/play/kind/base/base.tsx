// The board of the Embed and Video players: the backgrounds and the stickers. The video starts by itself, whatever the
// phase of the play is. Only these two kinds draw with it (no hide, show or hover effects: actions.ts).
//
// Owns: entry/module/{embed,video}/play/src/base/dom.rs. Consumers: kinds/{embed,video}/play/index.ts (the kind's View).
// Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { BackgroundsRaw } from "../../../../../systems/backgrounds/backgrounds";
import { checkStickersShown } from "../../../../../systems/stickers/embed/shown-host";
import { VIDEO_PLAYER_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { withCurrentTags } from "../../../../../systems/stickers/legacy-tags";
import { StickerRaw } from "../../../../../systems/stickers/sticker-raw";
import { createStickerOptions } from "./actions";
import styles from "./base.module.css";
import type { Base } from "./state";

/** What cannot be shown was found before this is made (checkRender below). */
export function BaseView(props: { readonly base: Base }): JSX.Element {
  const base = untrack(() => props.base);
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={base.backgrounds} themeId={base.themeId} />
      <For each={base.stickers.map(withCurrentTags)}>
        {(sticker) => <StickerRaw sticker={sticker} themeId={base.themeId} embedTags={VIDEO_PLAYER_EMBED_TAGS} opts={createStickerOptions(base, sticker)} />}
      </For>
    </span>
  );
}

/**
 * Legacy behavior: components/src/stickers/embed/dom.rs:540-541 (PB-Q-shared-board-508): an embed that cannot be shown is a
 * crash while the board is made, so the backgrounds and the other stickers do not appear either.
 */
export function checkRender(base: Base): void {
  checkStickersShown(base.stickers);
}
