// A choice of two or three, side by side.
//
// Consumers: ./content-step.tsx, ./suggest-panel.tsx. Cases: ../../editor.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import styles from "./steps.module.css";

export interface ChoiceProps<T extends string> {
  readonly label: string;
  readonly options: readonly { readonly value: T; readonly name: string }[];
  readonly value: T;
  readonly onChange: (value: T) => void;
}

export function Choice<T extends string>(props: ChoiceProps<T>): JSX.Element {
  return (
    <div class={styles["choice"]} role="group" aria-label={props.label}>
      <For each={props.options}>
        {({ value, name }) => (
          <button type="button" aria-pressed={props.value === value ? "true" : "false"} onClick={() => props.onChange(value)}>
            {name}
          </button>
        )}
      </For>
    </div>
  );
}
