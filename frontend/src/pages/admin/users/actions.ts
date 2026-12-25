// The requests for the list of users and the move to another page of it (frontend/apps/crates/entry/admin/src/users/actions.rs).
//
// Consumers: users, table. Cases: users.test.tsx.
import type { AdminUsersRoute, Client } from "../../../contract/index";
import type { Run } from "../../../lib/async-loader";
import { panic } from "../../../lib/crash";
import { pushState } from "../../../lib/routes";
import { userResponseToEditableUser } from "./editable-user";
import type { UsersState } from "./state";

const NOT_IMPLEMENTED = "not yet implemented";

export function loadData(state: UsersState): void {
  state.loader.load((run, client) => loadUsers(state, run, client));
}

/**
 * Legacy behavior: a failed request is a crash (frontend/apps/crates/entry/admin/src/users/actions.rs:53-61, 74-82,
 * PB-Q-admin-people-03).
 */
export async function loadUsers(state: UsersState, run: Run, client: Client): Promise<void> {
  const mode = state.fetchMode.get();
  const blocked = state.blockedFilter.get();
  const flagged = state.flaggedFilter.get();
  const query = { page: state.activePage.get(), ...(blocked === null ? {} : { blocked }), ...(flagged === null ? {} : { flagged }) };
  const answer = await run(mode === "Browse" ? client.withAuth("user.Browse", {}, query) : client.withAuth("user.SearchUser", {}, { q: mode.search, ...query }));
  if (!answer.ok) panic(NOT_IMPLEMENTED);
  state.users.set(answer.value.users.map(userResponseToEditableUser));
  state.totalPages.setNeq(answer.value.pages);
  state.totalUserCount.setNeq(answer.value.totalUserCount);
}

export function goToPage(state: UsersState, page: number): void {
  state.loader.load(async (run, client) => {
    state.activePage.set(page);
    await loadUsers(state, run, client);
  });
}

/** Legacy behavior: the router does not see this URL, so Back changes the address alone (users/actions.rs:93-96, PB-Q-admin-people-30). */
export function navigateTo(state: UsersState, route: AdminUsersRoute): void {
  state.route.set(route);
  pushState({ Admin: { Users: route } });
}
