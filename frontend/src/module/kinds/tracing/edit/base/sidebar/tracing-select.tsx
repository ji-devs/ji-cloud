// A select with a label. Some of its options are actions and not values, so it shows its value again after each choice.
//
// Owns: tracing-select of elements/src/module/tracing/edit/controls.ts. Consumers: content.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { createUniqueId, For } from "solid-js";
import { hostAttrs } from "../../../../../../ui/host";
import styles from "./tracing-select.module.css";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export interface TracingSelectProps {
  readonly label: string;
  readonly options: readonly SelectOption[];
  readonly value: string;
  readonly onSelect: (value: string) => void;
}

export function TracingSelect(props: TracingSelectProps): JSX.Element {
  const root = hostAttrs("TracingSelect", styles["host"], () => undefined);
  const id = createUniqueId();
  return (
    <span {...root}>
      <label class={styles["label"]} for={id}>
        {props.label}
      </label>
      <select
        data-shadow
        id={id}
        class={styles["select"]}
        form=""
        onChange={({ currentTarget }) => {
          props.onSelect(currentTarget.value);
          currentTarget.value = props.value;
        }}
      >
        <For each={props.options} keyed={false}>
          {(option) => (
            <option value={option().value} selected={option().value === props.value}>
              {option().label}
            </option>
          )}
        </For>
      </select>
    </span>
  );
}
