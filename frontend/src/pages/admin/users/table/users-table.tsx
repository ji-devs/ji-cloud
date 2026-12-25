// The table of the users with the search, the filter and the pages (frontend/apps/crates/entry/admin/src/users/table/dom.rs).
//
// Consumers: users. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { InputSearch } from "../../../../ui/input-search/input-search";
import { lessOne } from "../../tables/less-one";
import { PageControls } from "../../tables/page-controls";
import { PeopleTable } from "../../tables/people-table";
import { goToPage, loadData } from "../actions";
import type { UsersState } from "../state";
import { searchUsers } from "./actions";
import { createUsersTableState, searchCount } from "./state";
import { UserRow } from "./user-row";

const STR_HEADERS = [
  ...["Username", "First Name", "Family Name", "Email", "Login Type", "Blocked", "Flagged", "Badge", "Country", "State", "City"],
  ...["School/Organization", "Signup Date", "Last Login", "Language", "Subscription", "Subscription Change", "Period End"],
  ...["School Account", "Tier Override", "ClassMate", "Actions"],
];
const STR_SEARCH = "Search...";
const STR_ALL = "All users";
const STR_ACTIVE = "Active only";
const STR_FLAGGED = "Flagged only";
const STR_BLOCKED = "Blocked only";
const STR_USERS_FOUND = "users found";

/**
 * [blocked, flagged] of a filter's name; null is both.
 * Legacy behavior: the flagged list leaves out the blocked users, the blocked list has both (users/table/dom.rs:69-75, PB-Q-admin-people-12).
 */
function filtersOf(name: string): readonly [boolean | null, boolean | null] {
  switch (name) {
    case "all":
      return [null, null];
    case "flagged":
      return [false, true];
    case "blocked":
      return [true, null];
    default:
      return [false, false];
  }
}

export interface UsersTableProps {
  users: UsersState;
}

export function UsersTable(props: UsersTableProps): JSX.Element {
  const { users } = props;
  const state = createUsersTableState(users);
  // Boxed: 0 is a count too.
  const found = routedMemo(() => {
    const count = searchCount(state);
    return count === null ? undefined : { count };
  });
  const pages = routedMemo(() => {
    const count = users.totalPages.signal();
    return count === null ? undefined : { count };
  });
  const isNextDisabled = routedMemo(() => {
    const count = users.totalPages.signal();
    const active = users.activePage.signal();
    return count === null || active === lessOne(count);
  });
  // The gray rows are the even ones of all children, after the search, the filter and the pages, and the count when it is there.
  const isEven = (at: number): boolean => at % 2 === (emitted(found) === undefined ? 0 : 1);
  return (
    <PeopleTable
      headers={STR_HEADERS}
      hasBar
      search={
        <>
          <InputSearch placeholder={STR_SEARCH} onSearch={({ query }) => searchUsers(state, query)} />
          <UsersFilter users={users} />
          <Show when={emitted(found)} keyed>
            {({ count }) => <p>{`${count} ${STR_USERS_FOUND}`}</p>}
          </Show>
        </>
      }
      controls={
        <PageControls
          activePage={users.activePage.signal()}
          pages={emitted(pages)}
          isNextDisabled={emitted(isNextDisabled) ?? false}
          onGoToPrevious={() => goToPage(users, lessOne(users.activePage.get()))}
          onGoToNext={() => goToPage(users, (users.activePage.get() + 1) >>> 0)}
          onGoToPage={(page) => goToPage(users, page)}
        />
      }
    >
      <For each={users.users.signal()}>{(user, at) => <UserRow table={state} user={user} even={isEven(at())} />}</For>
    </PeopleTable>
  );
}

function UsersFilter(props: UsersTableProps): JSX.Element {
  const { users } = props;
  let select: HTMLSelectElement | undefined;
  const isFilter = (blocked: boolean | null, flagged: boolean | null): boolean => users.blockedFilter.signal() === blocked && users.flaggedFilter.signal() === flagged;
  const applyFilter = (): void => {
    const [blocked, flagged] = filtersOf(select?.value ?? "");
    users.blockedFilter.set(blocked);
    users.flaggedFilter.set(flagged);
    users.activePage.set(0);
    loadData(users);
  };
  return (
    <select ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", applyFilter)]} style={{ "margin-left": "10px", padding: "4px" }}>
      <option value="all" selected={isFilter(null, null)}>{STR_ALL}</option>
      <option value="active" selected={isFilter(false, false)}>{STR_ACTIVE}</option>
      <option value="flagged" selected={users.flaggedFilter.signal() === true}>{STR_FLAGGED}</option>
      <option value="blocked" selected={users.blockedFilter.signal() === true}>{STR_BLOCKED}</option>
    </select>
  );
}
