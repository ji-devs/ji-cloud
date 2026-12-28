// What a `child_signal` of the Rust shows for a Mutable<Option<T>>: made again each time the value is set, also to an
// equal one (entry/community/src/member_details/dom.rs:561-602, circle_details/dom.rs:276-317, circle_list/dom.rs:133-147).
//
// Consumers: the popups and players of the community pages. Cases: per-emission.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Mutable } from "../../lib/mutable";
import { emitted, routedMemo } from "../../lib/routed";

export interface PerEmissionProps<T> {
  /** Read once. null shows nothing. */
  of: Mutable<T | null>;
  children: (value: T) => JSX.Element;
}

export function PerEmission<T>(props: PerEmissionProps<T>): JSX.Element {
  const { of } = props;
  // A new object for each emission.
  const emission = routedMemo<{ readonly value: T } | null>(() => {
    const value = of.signal();
    return value === null ? null : { value };
  });
  return (
    <Show when={emitted(emission)} keyed>
      {(shown) => props.children(shown.value)}
    </Show>
  );
}
