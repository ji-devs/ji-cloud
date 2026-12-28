// The board of the Embed and Video players: the backgrounds and the stickers. Only these two kinds draw
// with it.
//
// Owns: entry/module/{embed,video}/play/src/base/dom.rs. Consumers: kinds/{embed,video}/play/index.ts (the kind's View).
// Cases: base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { BackgroundsRaw } from "../../../../../systems/backgrounds/backgrounds";
import { VIDEO_PLAYER_EMBED_TAGS } from "../../../../../systems/stickers/embed/tags";
import { withCurrentTags } from "../../../../../systems/stickers/legacy-tags";
import { StickerRaw } from "../../../../../systems/stickers/sticker-raw";
import { createStickerOptions } from "./actions";
import styles from "./base.module.css";
import type { Base } from "./state";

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
