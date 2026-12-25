// The box around a trace in the editor: its place, its drag and its menu (components/src/traces/edit/select/select_box/state.rs).
// Consumers: edit/select. Cases: edit.test.tsx.
import type { Transform } from "../../../../../../contract/index";
import type { Drag } from "../../../../../../lib/drag";
import type { Bounds } from "../../../../../../lib/math/bounds";
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import type { Pair } from "../../../../../../lib/stage";

export interface SelectBoxState {
  /** Where the menu opens, viewport px. */
  // Legacy behavior: components/src/traces/edit/select/select_box/state.rs:30 (PB-T107-trace-menu-stays-open): it stays
  // set while another trace is selected, so the menu comes back with the selection.
  readonly menuPos: Mutable<Readonly<Pair> | null>;
  readonly drag: Mutable<Drag<undefined> | null>;
  /** The transform being dragged; the trace gets it when the drag ends. */
  readonly transformOverride: Mutable<Transform>;
  /** The drawn shape's box as fractions of the stage; null while it is not on the page. */
  readonly bounds: Mutable<Bounds | null>;
  /** The drawn shape. */
  element: SVGElement | undefined;
}

export function createSelectBoxState(transform: Transform): SelectBoxState {
  return {
    menuPos: createMutable<Readonly<Pair> | null>(null),
    drag: createMutable<Drag<undefined> | null>(null),
    transformOverride: createMutable(transform),
    bounds: createMutable<Bounds | null>(null),
    element: undefined,
  };
}
