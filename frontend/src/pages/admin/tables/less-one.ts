// Consumers: the page controls of the users table; the image and curation tables have the same count. Cases:
// ../users/users.test.tsx.
import { panic } from "../../../lib/crash";
import { PANIC_MODE } from "../../../lib/env";

/**
 * A page number, or a number of pages, less 1.
 * Legacy behavior: u32, so below 0 the local build crashes and the others wrap around: Next works on an empty list
 * (frontend/apps/crates/entry/admin/src/users/table/dom.rs:108, 124, PB-Q-admin-people-13, PB-Q-admin-people-14).
 */
export function lessOne(pages: number): number {
  return pages === 0 && PANIC_MODE === "overlay" ? panic("attempt to subtract with overflow") : (pages - 1) >>> 0;
}
