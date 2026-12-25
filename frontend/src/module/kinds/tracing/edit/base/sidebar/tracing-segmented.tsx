// A row of options, one of them on: the sidebar's tabs, and the letter case.
//
// Owns: tracing-segmented of elements/src/module/tracing/edit/controls.ts. Consumers: content.tsx. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, untrack } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./tracing-segmented.module.css";

export interface SegmentedOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

export interface TracingSegmentedProps<Value extends string> {
  /** Read once. */
  readonly role: "tablist" | "radiogroup";
  readonly label?: string | undefined;
  readonly options: readonly SegmentedOption<Value>[];
  readonly value: Value;
  readonly onSelect: (value: Value) => void;
  readonly host?: HostProps | undefined;
}

export function TracingSegmented<Value extends string>(props: TracingSegmentedProps<Value>): JSX.Element {
  const root = hostAttrs("TracingSegmented", styles["host"], () => props.host);
  const role = untrack(() => props.role);
  const state = (value: Value): "true" | "false" => (value === props.value ? "true" : "false");
  return (
    <span {...root} role={role} aria-label={props.label}>
      <For each={props.options}>
        {({ value, label }) => (
          <button
            type="button"
            class={[styles["option"], value === props.value && styles["on"]]}
            role={role === "tablist" ? "tab" : "radio"}
            aria-selected={role === "tablist" ? state(value) : undefined}
            aria-checked={role === "tablist" ? undefined : state(value)}
            onClick={() => props.onSelect(value)}
          >
            {label}
          </button>
        )}
      </For>
    </span>
  );
}
