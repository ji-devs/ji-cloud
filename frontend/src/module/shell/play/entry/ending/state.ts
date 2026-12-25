// The end of a play: which ending it is, and whether its time is over.
//
// Owns: components/src/module/_common/play/entry/ending/state.rs. Consumers: ending.tsx.
// Cases: ../entry.test.tsx.
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { ModuleEnding } from "../state";

/** How long an ending lasts (ending/dom.rs:51). */
export const ENDING_FINISHED_MS = 3000;

export interface EndingState {
  readonly kind: ModuleEnding | null;
  readonly endingFinished: Mutable<boolean>;
}

export function createEndingState(kind: ModuleEnding | null): EndingState {
  return { kind, endingFinished: createMutable(kind === null) };
}
