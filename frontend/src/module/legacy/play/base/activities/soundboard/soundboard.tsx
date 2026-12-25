// The areas of the Soundboard: outlined while the hints show, else invisible until they were heard.
//
// Owns: entry/module/legacy/play/src/base/activities/soundboard/dom.rs. Consumers: ../activities.tsx.
// Cases: soundboard.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show, untrack } from "solid-js";
import { routedOnSettled } from "../../../../../../lib/routed";
import { resizeInfo } from "../../../../../../lib/stage";
import { HINT_TIME_MS } from "../../../config";
import styles from "../../styles.module.css";
import { HIDDEN_STYLE, HINT_STYLE, HotspotView, REVEALED_STYLE } from "../common/hotspot/hotspot";
import { clickItem, finishHints } from "./actions";
import type { Phase, Soundboard } from "./state";

interface SoundboardViewProps {
  /** Read once. */
  readonly state: Soundboard;
}

export function SoundboardView(props: SoundboardViewProps): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <div class={styles["fullStage"]} data-testid="legacy.soundboard">
      <Show when={state.phase.signal()} keyed>
        {(phase) => <Areas state={state} phase={phase} />}
      </Show>
    </div>
  );
}

function Areas(props: SoundboardViewProps & { readonly phase: Phase }): JSX.Element {
  const { state, isHint } = untrack(() => ({ state: props.state, isHint: props.phase === "Hints" }));
  routedOnSettled(() => {
    if (!isHint) return;
    const timer = setTimeout(() => finishHints(state), HINT_TIME_MS);
    return () => clearTimeout(timer);
  });
  return (
    <svg class={styles["fullStage"]}>
      <Show when={resizeInfo()} keyed>
        {(info) => (
          <For each={state.items}>
            {(item) => (
              <HotspotView
                hotspot={item.hotspot}
                info={info}
                shapeStyle={isHint ? HINT_STYLE : item.isRevealed.signal() ? REVEALED_STYLE : HIDDEN_STYLE}
                onSelect={isHint ? undefined : () => clickItem(state, item)}
              />
            )}
          </For>
        )}
      </Show>
    </svg>
  );
}
