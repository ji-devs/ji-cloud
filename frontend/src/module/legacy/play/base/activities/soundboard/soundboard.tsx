// The areas of the Soundboard: outlined while the hints show, else invisible until they were heard.
//
// Owns: entry/module/legacy/play/src/base/activities/soundboard/dom.rs. Consumers: ../activities.tsx.
// Cases: soundboard.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { routedEffect } from "../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../lib/stage";
import type { ShapeStyle } from "../../../../../systems/traces/svg/state";
import { HINT_TIME_MS } from "../../../config";
import styles from "../../styles.module.css";
import { HIDDEN_STYLE, HINT_STYLE, HotspotView, REVEALED_STYLE } from "../common/hotspot/hotspot";
import { clickItem, finishHints } from "./actions";
import type { Soundboard, SoundboardItem } from "./state";

interface SoundboardViewProps {
  /** Read once. */
  readonly state: Soundboard;
}

export function SoundboardView(props: SoundboardViewProps): JSX.Element {
  const state = untrack(() => props.state);
  const { phase, items } = state;
  routedEffect(
    () => phase.signal(),
    (now) => {
      if (now !== "Hints") return;
      const timer = setTimeout(() => finishHints(state), HINT_TIME_MS);
      return () => clearTimeout(timer);
    },
  );
  const styleOf = ({ isRevealed }: SoundboardItem): ShapeStyle => {
    if (phase.signal() === "Hints") return HINT_STYLE;
    return isRevealed.signal() ? REVEALED_STYLE : HIDDEN_STYLE;
  };
  const select = (item: SoundboardItem): void => {
    if (phase.get() !== "Hints") clickItem(state, item);
  };
  return (
    <div class={styles["fullStage"]} data-testid="legacy.soundboard">
      <svg class={styles["fullStage"]}>
        <For each={items}>{(item) => <HotspotView hotspot={item.hotspot} info={resizeInfo()} shapeStyle={styleOf(item)} onSelect={() => select(item)} />}</For>
      </svg>
    </div>
  );
}
