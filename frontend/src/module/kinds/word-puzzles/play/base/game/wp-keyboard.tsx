// The on-screen keyboard of a crossword: rows of letters, and the delete key at the end of the last one.
//
// Owns: wp-keyboard in elements/src/module/word-puzzles/play/clue-panel.ts. Consumers: ./game.tsx.
// Cases: ../base.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { Icon } from "../../../components/icon";
import styles from "./wp-keyboard.module.css";

export interface WpKeyboardProps {
  readonly rows: readonly (readonly string[])[];
  readonly rtl: boolean;
  readonly deleteLabel: string;
  readonly onKey: (key: string) => void;
  readonly host?: HostProps;
}

export function WpKeyboard(props: WpKeyboardProps): JSX.Element {
  const root = hostAttrs("WpKeyboard", styles["host"], () => props.host);
  return (
    <span {...root} data-rtl={props.rtl}>
      <For each={props.rows}>
        {(row, index) => (
          <div class={styles["row"]} dir={props.rtl ? "rtl" : "ltr"}>
            <For each={row}>
              {(key) => (
                <button type="button" form="" class={styles["key"]} onClick={() => props.onKey(key)}>
                  {key}
                </button>
              )}
            </For>
            <Show when={index() === props.rows.length - 1}>
              <button type="button" form="" class={[styles["key"], styles["back"]]} aria-label={props.deleteLabel} onClick={() => props.onKey("Backspace")}>
                <Icon name="backspace" size={22} class={styles["icon"]} />
              </button>
            </Show>
          </div>
        )}
      </For>
    </span>
  );
}
