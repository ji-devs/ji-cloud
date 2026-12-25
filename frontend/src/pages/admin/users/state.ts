// The users page: which users, what is shown of them and the page of the list.
//
// Consumers: users, table. Cases: users.test.tsx.
import type { UserId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createTasks, type Tasks } from "../tasks";
import type { EditableUser } from "./editable-user";

export interface UsersState {
  /** The page of one user has a table with this user only; null for all of them. */
  readonly userId: UserId | null;
  /** null until the first answer. */
  readonly users: Mutable<readonly EditableUser[] | null>;
  readonly hasFailed: Mutable<boolean>;
  /** Empty for no search. */
  readonly query: Mutable<string>;
  /** How many users the search found; null without one, and until its answer. */
  readonly foundCount: Mutable<number | null>;
  /** Reads the list. */
  readonly loader: AsyncLoader;
  /** What is done to a user. */
  readonly tasks: Tasks;
  /** Counted from 0. */
  readonly activePage: Mutable<number>;
  /** null until the first answer. */
  readonly totalPages: Mutable<number | null>;
  /** null: both. */
  readonly blockedFilter: Mutable<boolean | null>;
  readonly flaggedFilter: Mutable<boolean | null>;
}

export function createUsersState(userId: UserId | null): UsersState {
  // A single user is shown whatever is the matter with them.
  const filter = userId === null ? false : null;
  return {
    userId,
    users: createMutable<readonly EditableUser[] | null>(null),
    hasFailed: createMutable(false),
    query: createMutable(""),
    foundCount: createMutable<number | null>(null),
    loader: createAsyncLoader(),
    tasks: createTasks(),
    activePage: createMutable(0),
    totalPages: createMutable<number | null>(null),
    blockedFilter: createMutable<boolean | null>(filter),
    flaggedFilter: createMutable<boolean | null>(filter),
  };
}
