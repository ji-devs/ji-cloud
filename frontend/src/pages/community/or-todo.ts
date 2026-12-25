// What the pages do with a failed request where the Rust has `Err(_) => todo!()`.
//
// Consumers: every loader of the community pages.
import type { Result } from "../../contract/index";
import { panic } from "../../lib/crash";

/**
 * The value of an answer. Legacy behavior: a failed request is a crash; there is no message and no retry
 * (frontend/apps/crates/entry/community/src/landing/actions.rs:46, PB-Q-community-01).
 */
export function orTodo<T>(answer: Result<T, unknown>): T {
  return answer.ok ? answer.value : panic("not yet implemented");
}
