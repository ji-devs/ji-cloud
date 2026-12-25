// The words of an Assess & Review JIG, to read only: each answer of the bank with its question.
//
// Owns: wp-bank-words in elements/src/module/word-puzzles/edit/sidebar.ts. Consumers: ./content.tsx.
// Cases: ./sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { DIR_AUTO } from "../../../../../../ui/direction";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./wp-bank-words.module.css";

export interface WpBankWordsProps {
  readonly label: string;
  readonly rows: readonly { readonly text: string; readonly clue: string }[];
  readonly host?: HostProps;
}

export function WpBankWords(props: WpBankWordsProps): JSX.Element {
  const root = hostAttrs("WpBankWords", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span class={styles["label"]}>{props.label}</span>
      <ol class={styles["list"]} aria-label={props.label}>
        <For each={props.rows}>
          {({ text, clue }, at) => (
            <li class={styles["row"]}>
              <span class={styles["num"]} aria-hidden="true">
                {at() + 1}
              </span>
              <div class={styles["body"]}>
                <span class={styles["word"]} dir={DIR_AUTO}>
                  {text}
                </span>
                <Show when={clue !== ""}>
                  <span class={styles["clue"]} dir={DIR_AUTO}>
                    {clue}
                  </span>
                </Show>
              </div>
            </li>
          )}
        </For>
      </ol>
    </span>
  );
}
