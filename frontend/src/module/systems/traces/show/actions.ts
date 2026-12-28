// Selection of a shown trace (components/src/traces/show/actions.rs). Cases: show.test.tsx.
import type { TracesShowState } from "./state";

/** select_index: does nothing without an onSelect. */
export function selectShownTrace(state: TracesShowState, index: number): void {
  if (state.onSelect === undefined) return;
  state.onSelect(index);
  state.selectedIndex.set(index);
}
