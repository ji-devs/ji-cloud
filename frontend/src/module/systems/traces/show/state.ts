// Traces that are shown but not edited (components/src/traces/show/state.rs).
// Consumers: the players and editors of the design kinds with traces. Cases: show.test.tsx.
import type { Trace } from "../../../../contract/index";
import { createMutable, type Mutable } from "../../../../lib/mutable";

export type TracesShowMode =
  /** Holes in a dark shade, each with a stroke. */
  | { readonly kind: "cutout" }
  /** Light strokes. */
  | { readonly kind: "solid" }
  /** Nothing to see; a click still counts. */
  | { readonly kind: "hidden" }
  /** The indexes in `lookup` are solid, the others hidden. */
  | { readonly kind: "hiddenSolidMap"; readonly lookup: Mutable<ReadonlySet<number>> };

export interface TracesShowState {
  readonly traces: readonly Trace[];
  readonly mode: TracesShowMode;
  /** Absent: the traces take no pointer events. */
  readonly onSelect: ((index: number) => void) | undefined;
  readonly selectedIndex: Mutable<number | null>;
}

export function createTracesShowState(traces: readonly Trace[], mode: TracesShowMode, onSelect?: (index: number) => void): TracesShowState {
  return { traces, mode, onSelect, selectedIndex: createMutable<number | null>(null) };
}
