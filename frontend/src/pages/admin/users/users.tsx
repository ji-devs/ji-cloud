// The users (frontend/apps/crates/entry/admin/src/users/dom.rs).
//
// Consumers: pages/admin/router. Cases: users.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AdminUsersRoute } from "../../../contract/index";
import { panic } from "../../../lib/crash";
import { emitted, routedMemo } from "../../../lib/routed";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { loadData } from "./actions";
import { createUsersState } from "./state";
import { UsersTable } from "./table/users-table";

export interface UsersPageProps {
  /** Read once: the router makes a new page for another URL. */
  route: AdminUsersRoute;
}

export function UsersPage(props: UsersPageProps): JSX.Element {
  const state = createUsersState(props.route);
  loadData(state);
  // Legacy behavior: the page of one user was never written, so its URL and a click on a username are a crash, after the
  // request for the list (frontend/apps/crates/entry/admin/src/users/dom.rs:29, PB-Q-admin-people-01).
  const isTable = routedMemo<true>(() => state.route.signal() === "Table" || panic("not yet implemented"));
  return (
    <span data-component="UsersPage">
      <WindowLoaderBlock visible={state.loader.isLoading()} />
      <Show when={emitted(isTable)}>
        <UsersTable users={state} />
      </Show>
    </span>
  );
}
