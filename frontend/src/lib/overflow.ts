// Whole-number arithmetic that Rust checks in the local build only.
//
// Owns: subtractOne. Consumers: the players of Card Quiz and Matching (their number of choices).
// Cases: overflow.test.ts.
import { panic } from "./crash";
import { PANIC_MODE } from "./env";

/** `amount - 1` of a usize: at 0 the local build crashes, the optimized ones wrap to more than any list has. */
export function subtractOne(amount: number): number {
  if (amount > 0) return amount - 1;
  return PANIC_MODE === "overlay" ? panic("attempt to subtract with overflow") : Infinity;
}
