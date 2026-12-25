// The design of a slide: its backgrounds, the ground that takes the clicks beside the stickers, and the stickers.
//
// Owns: entry/module/legacy/play/src/base/design/dom.rs. Consumers: ../base.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { onCapture } from "../../../../../lib/listen";
import { designMediaUrl } from "../state";
import styles from "../styles.module.css";
import type { Design } from "./state";
import { StickerView } from "./sticker/sticker";

export function DesignView(props: { /** Read once. */ readonly design: Design }): JSX.Element {
  const { base, stickers } = untrack(() => props.design);
  return (
    <span data-testid="legacy.design">
      <For each={base.slide.design.bgs}>{(src) => <img class={styles["fullStage"]} src={designMediaUrl(base, src)} data-testid="legacy.background" />}</For>
      <div ref={onCapture("click", () => base.bgClickListener?.())} class={styles["fullStage"]} data-testid="legacy.ground" />
      <For each={stickers}>{(sticker) => <StickerView sticker={sticker} />}</For>
    </span>
  );
}
