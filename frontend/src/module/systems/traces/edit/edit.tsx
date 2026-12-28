// The trace editor (components/src/traces/edit/dom.rs). Consumers and cases: edit/state.ts.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { Draw } from "./draw/draw";
import { Select } from "./select/select";
import type { TracesEditState } from "./state";

export interface TracesEditProps {
  /** Read once. */
  state: TracesEditState;
}

export function TracesEdit(props: TracesEditProps): JSX.Element {
  const state = untrack(() => props.state);
  return (
    <span>
      <Show when={state.phase.signal()} keyed>
        {(phase) => (phase.kind === "draw" ? <Draw parent={state} state={phase.draw} /> : <Select state={state} />)}
      </Show>
    </span>
  );
}
