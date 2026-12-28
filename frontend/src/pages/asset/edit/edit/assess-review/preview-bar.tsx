// The bar under the preview of an Assess & Review JIG (elements/src/entry/asset/edit/assess-review/preview-bar.ts).
// Consumer: ../preview-popup.tsx, which makes room for it under the player.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import styles from "./preview-bar.module.css";

const STR_RESHUFFLED = "Questions are reshuffled every play";
const STR_SAME = "Every play has the same questions";
const STR_RESHUFFLED_ICON = "⤨";
const STR_CHANGE_LOOK = "Change look";
const STR_PUBLISH = "Looks good — Publish";

export interface PreviewBarProps {
  readonly isReshuffled: boolean;
  readonly onChangeLook: () => void;
  readonly onPublish: () => void;
}

export function PreviewBar(props: PreviewBarProps): JSX.Element {
  return (
    <span class={styles["host"]} data-component="PreviewBar">
      <div class={styles["start"]}>
        <span class={styles["pill"]}>
          <Show when={props.isReshuffled} fallback={STR_SAME}>
            <span aria-hidden="true">{STR_RESHUFFLED_ICON}</span>
            {STR_RESHUFFLED}
          </Show>
        </span>
        <button form="" type="button" class={styles["changeLook"]} onClick={() => props.onChangeLook()}>
          {STR_CHANGE_LOOK}
        </button>
      </div>
      <button form="" type="button" class={styles["publish"]} onClick={() => props.onPublish()}>
        {STR_PUBLISH}
      </button>
    </span>
  );
}
