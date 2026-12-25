// The table of the users: its search text and the loader of the row actions
// (frontend/apps/crates/entry/admin/src/users/table/state.rs).
//
// Consumers: users-table and its cells. Cases: ../users.test.tsx.
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import type { UsersState } from "../state";

export interface UsersTableState {
  /**
   * Legacy behavior: one loader for the search and every action of every row, so a second action drops the answer to the
   * first, and nothing shows that something loads (frontend/apps/crates/entry/admin/src/users/table/state.rs:9,
   * PB-Q-admin-people-07, PB-Q-admin-people-08, PB-Q-admin-people-51).
   */
  readonly loader: AsyncLoader;
  readonly searchQuery: Mutable<string>;
  readonly users: UsersState;
}

export function createUsersTableState(users: UsersState): UsersTableState {
  return { loader: createAsyncLoader(), searchQuery: createMutable(""), users };
}

/**
 * How many users a search found; null while browsing. A tracked read.
 * Legacy behavior: before the answer it is the number of the list before (users/table/state.rs:24-37, PB-Q-admin-people-11).
 */
export function searchCount(state: UsersTableState): number | null {
  const count = state.users.totalUserCount.signal();
  const mode = state.users.fetchMode.signal();
  if (isDebugLog(REMOTE_TARGET)) console.info("match statement");
  return mode === "Browse" ? null : count;
}
