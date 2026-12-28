// The requests for the list of users.
//
// Consumers: users, table. Cases: users.test.tsx.
import type { UserId } from "../../../contract/index";
import { goToUrl, routeToString } from "../../../lib/routes";
import { trim } from "../../../lib/trim";
import { userResponseToEditableUser } from "./editable-user";
import type { UsersState } from "./state";

/** Reads the page of the list that is open, with the search and the filter. */
export function loadUsers(state: UsersState): void {
  state.hasFailed.set(false);
  state.loader.load(async (run, client) => {
    const query = state.query.get();
    const blocked = state.blockedFilter.get();
    const flagged = state.flaggedFilter.get();
    const request = {
      ...(state.userId === null ? {} : { userId: state.userId }),
      page: state.activePage.get(),
      ...(blocked === null ? {} : { blocked }),
      ...(flagged === null ? {} : { flagged }),
    };
    const answer = await run(query === "" ? client.withAuth("user.Browse", {}, request) : client.withAuth("user.SearchUser", {}, { q: query, ...request }));
    if (!answer.ok) {
      state.users.set([]);
      state.hasFailed.set(true);
      return;
    }
    const { users, pages, totalUserCount } = answer.value;
    // The list can have become shorter meanwhile.
    if (state.activePage.get() > 0 && state.activePage.get() >= pages) {
      goToPage(state, Math.max(pages - 1, 0));
      return;
    }
    state.users.set(users.map(userResponseToEditableUser));
    state.totalPages.setNeq(pages);
    state.foundCount.set(query === "" ? null : totalUserCount);
  });
}

export function goToPage(state: UsersState, page: number): void {
  state.activePage.set(page);
  loadUsers(state);
}

export function searchUsers(state: UsersState, query: string): void {
  state.query.set(trim(query));
  state.foundCount.set(null);
  goToPage(state, 0);
}

/** The page of one user, or the table. */
export function navigateTo(id: UserId | null): void {
  goToUrl(routeToString({ Admin: { Users: id === null ? "Table" : { User: id } } }));
}
