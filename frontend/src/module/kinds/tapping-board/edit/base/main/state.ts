// What the stage of the Listen & Learn editor shows: the stickers to edit, or in the third step the areas over them.
//
// Owns: entry/module/tapping-board/edit/src/base/main/state.rs. Consumers: main.tsx. Cases: main.test.tsx.
import type { Base } from "../state";

export type Phase = "Layout" | "Trace";

/** phase_signal: reactive; its reader skips a step that leaves it the same. */
export function phase(base: Pick<Base, "step">): Phase {
  return base.step.signal() === "Three" ? "Trace" : "Layout";
}
