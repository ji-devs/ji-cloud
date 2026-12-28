// The canvas of the editor over the theme's background: the toolbar, the grid, and the note and caption under it.
//
// Owns: wp-edit-canvas in elements/src/module/word-puzzles/edit/canvas.ts. Consumers: ./main.tsx. Cases: ./main.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-edit-canvas.module.css";

export interface WpEditCanvasProps {
  readonly caption: string;
  readonly note?: string;
  /** Shown in place of the grid when it is not empty. */
  readonly empty: string;
  readonly toolbarStart?: JSX.Element;
  readonly toolbarEnd?: JSX.Element;
  readonly children?: JSX.Element;
  readonly host?: HostProps;
}

export function WpEditCanvas(props: WpEditCanvasProps): JSX.Element {
  const root = hostAttrs("WpEditCanvas", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["toolbar"]}>
        <div>{props.toolbarStart}</div>
        <div>{props.toolbarEnd}</div>
      </div>
      <div class={styles["center"]}>
        <Show when={props.empty !== ""} fallback={props.children}>
          <div class={styles["empty"]} role="status">
            {props.empty}
          </div>
        </Show>
      </div>
      <div class={styles["bottom"]}>
        <Show when={(props.note ?? "") !== ""}>
          <span class={styles["note"]} role="status">
            {props.note}
          </span>
        </Show>
        <Show when={props.caption !== ""}>
          <p class={styles["caption"]}>{props.caption}</p>
        </Show>
      </div>
    </span>
  );
}
