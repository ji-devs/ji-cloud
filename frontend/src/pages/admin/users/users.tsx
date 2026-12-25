// The users: the table of all, or the same table with one of them.
//
// Consumers: pages/admin/router. Cases: users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AdminUsersRoute, UserId } from "../../../contract/index";
import { emitted, routedMemo } from "../../../lib/routed";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { loadUsers } from "./actions";
import { createUsersState, type UsersState } from "./state";
import { UsersTable } from "./table/users-table";

export interface UsersPageProps {
  route: AdminUsersRoute;
}

/** The table keeps its search, filter and page while one user is open. */
export function UsersPage(props: UsersPageProps): JSX.Element {
  const all = createUsersState(null);
  // Boxed: undefined would be no page.
  const shown = routedMemo((): { readonly userId: UserId | null } => ({ userId: props.route === "Table" ? null : props.route.User }));
  return (
    <span data-component="UsersPage">
      <Show when={emitted(shown)} keyed>
        {({ userId }) => <Users state={userId === null ? all : createUsersState(userId)} />}
      </Show>
    </span>
  );
}

function Users(props: { state: UsersState }): JSX.Element {
  const { state } = props;
  loadUsers(state);
  return (
    <>
      <WindowLoaderBlock visible={state.loader.isLoading() || state.tasks.isRunning()} />
      <UsersTable state={state} />
    </>
  );
}
