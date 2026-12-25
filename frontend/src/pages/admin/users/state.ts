// The users page: which users, what is shown of them and the page of the list
// (frontend/apps/crates/entry/admin/src/users/state.rs).
//
// Consumers: users, table. Cases: users.test.tsx.
import type { AdminUsersRoute } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { EditableUser } from "./editable-user";

export type FetchMode = "Browse" | { readonly search: string };

export interface UsersState {
  readonly route: Mutable<AdminUsersRoute>;
  readonly users: Mutable<readonly EditableUser[]>;
  readonly fetchMode: Mutable<FetchMode>;
  /** The page's requests, with the spinner over the page. The row actions have a loader of their own. */
  readonly loader: AsyncLoader;
  /** Counted from 0. */
  readonly activePage: Mutable<number>;
  /** null until the first answer. */
  readonly totalPages: Mutable<number | null>;
  readonly totalUserCount: Mutable<number>;
  /** null: both. */
  readonly blockedFilter: Mutable<boolean | null>;
  readonly flaggedFilter: Mutable<boolean | null>;
}

export function createUsersState(route: AdminUsersRoute): UsersState {
  return {
    route: createMutable(route),
    users: createMutable<readonly EditableUser[]>([]),
    fetchMode: createMutable<FetchMode>("Browse"),
    loader: createAsyncLoader(),
    activePage: createMutable(0),
    totalPages: createMutable<number | null>(null),
    totalUserCount: createMutable(0),
    blockedFilter: createMutable<boolean | null>(false),
    flaggedFilter: createMutable<boolean | null>(false),
  };
}
