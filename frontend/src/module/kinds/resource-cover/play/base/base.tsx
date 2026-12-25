// The Resource Cover player's view: the backgrounds and the stickers.
//
// Owns: entry/module/resource-cover/play/src/base/dom.rs. Consumers: ../index.ts (the kind's View).
// Differs from cover: entry/module/resource-cover/play/src/base/dom.rs:9-20: no audio, and it never moves on by itself.
// Cases: ../index.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import type { Base } from "../../../../groups/design/play/kind/base/state";
import { BackgroundsRaw } from "../../../../systems/backgrounds/backgrounds";
import { PLAYER_EMBED_TAGS } from "../../../../systems/stickers/embed/tags";
import { StickersRaw } from "../../../../systems/stickers/stickers-raw";
import styles from "./base.module.css";

export function ResourceCoverView(props: { readonly base: Base }): JSX.Element {
  const { backgrounds, stickers, themeId } = untrack(() => props.base);
  return (
    <span class={styles["contents"]} data-slot="main">
      <BackgroundsRaw backgrounds={backgrounds} themeId={themeId} />
      <StickersRaw stickers={stickers} themeId={themeId} embedTags={PLAYER_EMBED_TAGS} />
    </span>
  );
}
