// How loud a sound is, from its beginning to its end.
//
// Consumers: ./say-screen.tsx, ./score-screen.tsx. Cases: ../player.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import styles from "./view.module.css";

export interface BarsProps {
  readonly color: "blue" | "red";
  /** Each 0 to 1. */
  readonly bars: readonly number[];
}

export function Bars(props: BarsProps): JSX.Element {
  return (
    <div class={styles["bars"]} data-color={props.color} aria-hidden="true">
      <For each={props.bars} keyed={false}>
        {(bar) => <span data-quiet={bar() === 0 ? "true" : "false"} style={{ height: `${Math.round(8 + bar() * 92)}%` }} />}
      </For>
    </div>
  );
}
