// What a screen shows in one place, made anew for every value.
// Consumers: pages/kids. Cases: aloud.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";

export interface SwapProps<T extends object> {
  /** A new object is new content, also when it says the same. */
  value: T | null | undefined;
  /** Without a value. */
  fallback?: JSX.Element;
  children: (value: T) => JSX.Element;
}

export function Swap<T extends object>(props: SwapProps<T>): JSX.Element {
  return (
    <Show when={props.value} keyed fallback={props.fallback}>
      {(value) => <>{untrack(() => props.children(value))}</>}
    </Show>
  );
}
