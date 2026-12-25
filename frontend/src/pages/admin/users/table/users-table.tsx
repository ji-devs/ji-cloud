// The table of the users with the search, the filter and the pages; of one user without them.
//
// Consumers: users. Cases: ../users.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { ButtonRect } from "../../../../ui/button-rect/button-rect";
import { InputSearch } from "../../../../ui/input-search/input-search";
import { PageFailed, PageNotFound } from "../../../../ui/page-message/page-message";
import { PageControls } from "../../tables/page-controls";
import { PeopleTable } from "../../tables/people-table";
import { goToPage, loadUsers, navigateTo, searchUsers } from "../actions";
import type { UsersState } from "../state";
import { UserRow } from "./user-row";
import styles from "./users-table.module.css";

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
const STR_USER_FOUND = "1 user found";
const STR_FILTER = "Which users";
const STR_BACK = "Back to all users";

/** [blocked, flagged] of a filter's name; null is both. */
const FILTERS: Readonly<Record<string, readonly [boolean | null, boolean | null]>> = {
  all: [null, null],
  active: [false, false],
  flagged: [null, true],
  blocked: [true, null],
};

export interface UsersTableProps {
  state: UsersState;
}

export function UsersTable(props: UsersTableProps): JSX.Element {
  const { state } = props;
  // Boxed: the list of pages is made anew with every answer.
  const pages = routedMemo(() => {
    const count = state.totalPages.signal();
    return count === null ? undefined : { count };
  });
  const isNextDisabled = (): boolean => state.activePage.signal() + 1 >= (state.totalPages.signal() ?? 0);
  const found = (): string | null => {
    const count = state.foundCount.signal();
    return count === null ? null : count === 1 ? STR_USER_FOUND : `${count} ${STR_USERS_FOUND}`;
  };
  const isMissing = (): boolean => state.userId !== null && !state.hasFailed.signal() && state.users.signal()?.length === 0;
  return (
    <Show when={!isMissing()} fallback={<PageNotFound />}>
      <Show when={state.userId !== null}>
        <div class={styles["back"]}>
          <ButtonRect kind="text" color="blue" host={{ ref: onCapture("click", () => navigateTo(null)) }}>
            {STR_BACK}
          </ButtonRect>
        </div>
      </Show>
      <PeopleTable
        headers={STR_HEADERS}
        hasBar={state.userId === null}
        search={
          <>
            <InputSearch placeholder={STR_SEARCH} value={state.query.get()} onSearch={({ query }) => searchUsers(state, query)} />
            <UsersFilter state={state} />
            <Show when={found()}>
              <p role="status">{found()}</p>
            </Show>
          </>
        }
        controls={
          <PageControls
            activePage={state.activePage.signal()}
            pages={emitted(pages)}
            isNextDisabled={isNextDisabled()}
            onGoToPrevious={() => goToPage(state, Math.max(state.activePage.get() - 1, 0))}
            onGoToNext={() => goToPage(state, state.activePage.get() + 1)}
            onGoToPage={(page) => goToPage(state, page)}
          />
        }
      >
        <For each={state.users.signal() ?? []}>{(user, at) => <UserRow state={state} user={user} even={at() % 2 === 1} />}</For>
      </PeopleTable>
      <Show when={state.hasFailed.signal()}>
        <PageFailed onRetry={() => loadUsers(state)} />
      </Show>
    </Show>
  );
}

function UsersFilter(props: UsersTableProps): JSX.Element {
  const { state } = props;
  let select: HTMLSelectElement | undefined;
  const isFilter = (name: string): boolean => FILTERS[name]?.[0] === state.blockedFilter.signal() && FILTERS[name]?.[1] === state.flaggedFilter.signal();
  const applyFilter = (): void => {
    const [blocked, flagged] = FILTERS[select?.value ?? ""] ?? [null, null];
    state.blockedFilter.set(blocked);
    state.flaggedFilter.set(flagged);
    state.foundCount.set(null);
    goToPage(state, 0);
  };
  return (
    <select aria-label={STR_FILTER} class={styles["filter"]} ref={[(element: HTMLSelectElement) => { select = element; }, onCapture("change", applyFilter)]}>
      <option value="all" selected={isFilter("all")}>{STR_ALL}</option>
      <option value="active" selected={isFilter("active")}>{STR_ACTIVE}</option>
      <option value="flagged" selected={isFilter("flagged")}>{STR_FLAGGED}</option>
      <option value="blocked" selected={isFilter("blocked")}>{STR_BLOCKED}</option>
    </select>
  );
}
