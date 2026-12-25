// Whether the user asked for less motion, as it is now.
//
// Owns: the media query of elements/src/module/tracing/board.ts:263-282. Consumers: tracing-board.tsx.
// Cases: tracing-board.test.tsx.
import type { Accessor } from "solid-js";
import { createMutable } from "../../../../lib/mutable";
import { routedOnSettled } from "../../../../lib/routed";

/** Call it in a component body. */
export function createReducedMotion(): Accessor<boolean> {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReduced = createMutable(query.matches);
  routedOnSettled(() => {
    const change = (event: MediaQueryListEvent): void => isReduced.set(event.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  });
  return isReduced.signal;
}
