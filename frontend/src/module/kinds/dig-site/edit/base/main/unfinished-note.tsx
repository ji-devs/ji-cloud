// Why the teacher can't go on: some artifacts have nothing to tell students yet.
//
// Consumers: ./artifact-grid.tsx, ./period-choice.tsx, ./site-plan.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { unfinished, type Base } from "../state";
import styles from "./main.module.css";

const messageFor = (left: number, all: number, isRefused: boolean): string =>
  `${isRefused ? `Finish your artifacts first: ${left} of ${all}` : `${left} of ${all} artifacts`} still ${left === 1 ? "needs" : "need"} a name and information, or your recording.`;

export function UnfinishedNote(props: { readonly base: Base }): JSX.Element {
  return (
    <p class={styles["unfinished"]} role="status" data-refused={props.base.isRefused.signal() ? "true" : "false"} data-testid="digSite.unfinished">
      <Show when={unfinished(props.base) > 0}>{messageFor(unfinished(props.base), props.base.artifacts.signal().length, props.base.isRefused.signal())}</Show>
    </p>
  );
}
