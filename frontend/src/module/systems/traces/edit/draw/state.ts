// Drawing one trace: the pointer's points, then the shape made of them with its transform box and menu
// (components/src/traces/edit/draw/state.rs).
// Consumers: edit/actions.ts, edit/draw. Cases: draw.test.ts.
import type { Trace, TraceKind } from "../../../../../contract/index";
import type { Drag } from "../../../../../lib/drag";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { Pair } from "../../../../../lib/stage";
import { recreateDeco } from "./actions";
import { createDrawTrace, type DrawTrace } from "./trace/state";

/** The menu and the transform box; a new value places both again. */
export interface DrawMenu {
  readonly trace: DrawTrace;
}

export interface DrawState {
  readonly trace: DrawTrace;
  /** Fractions of the stage. */
  readonly drawPoints: Mutable<readonly Readonly<Pair>[]>;
  /** The shape is shown instead of the line that follows the pointer. */
  readonly displayTrace: Mutable<boolean>;
  readonly drag: Mutable<Drag<undefined> | null>;
  readonly menu: Mutable<DrawMenu | null>;
  /** null: cancelled. */
  readonly onFinished: (trace: Trace | null) => void;
  /** The trace that is redrawn. */
  readonly initIndex: number | null;
  readonly defaultKind: TraceKind;
}

/** Draw::new; `init` is an existing trace to change, with its index. */
export function createDrawState(init: readonly [number, Trace] | null, defaultKind: TraceKind, onFinished: (trace: Trace | null) => void): DrawState {
  const menu = createMutable<DrawMenu | null>(null);
  const state: DrawState = {
    // The same menu again: it moves to the box's new place.
    trace: createDrawTrace(init?.[1] ?? null, defaultKind, () => {
      const current = menu.get();
      if (current !== null) menu.set(current);
    }),
    drawPoints: createMutable<readonly Readonly<Pair>[]>([]),
    displayTrace: createMutable(false),
    drag: createMutable<Drag<undefined> | null>(null),
    menu,
    onFinished,
    initIndex: init?.[0] ?? null,
    defaultKind,
  };
  if (init !== null) {
    state.displayTrace.setNeq(true);
    recreateDeco(state);
  }
  return state;
}

/**
 * reshape_menu_options_signal: tracked. An existing trace has no points here until it is drawn again, so its menu only
 * confirms.
 */
export function hasReshapeOptions(state: DrawState): boolean {
  return state.drawPoints.signal().length > 2;
}
