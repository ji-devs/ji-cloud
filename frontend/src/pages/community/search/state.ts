// The search of members and circles, six at a time (frontend/apps/crates/entry/community/src/search/{state,actions}.rs).
//
// Consumers: community-search. Cases: community-search.test.tsx.
import type { Circle, Client, CommunitySearchQuery, PublicUser } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader, type Run } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { acting, loading, orFail } from "../request-failed";

const SEARCH_PAGE_LIMIT = 6;

export interface Results<T> {
  /** All pages loaded so far. */
  readonly items: Mutable<readonly T[]>;
  /** The number of matches. */
  readonly count: Mutable<number>;
}

export interface CommunitySearchState {
  readonly query: CommunitySearchQuery;
  /** Legacy behavior: one for both lists, so each "See more" disables the other (search/state.rs:16, PB-Q-community-29). */
  readonly loader: AsyncLoader;
  readonly members: Results<PublicUser>;
  readonly circles: Results<Circle>;
}

export function createSearchState(query: CommunitySearchQuery): CommunitySearchState {
  return {
    query,
    loader: createAsyncLoader(),
    members: { items: createMutable<readonly PublicUser[]>([]), count: createMutable(0) },
    circles: { items: createMutable<readonly Circle[]>([]), count: createMutable(0) },
  };
}

function add<T>(results: Results<T>, items: readonly T[], count: number): void {
  results.items.update((loaded) => [...loaded, ...items]);
  results.count.setNeq(count);
}

/** Legacy behavior: an empty search is sent without `q` and finds everything (entry/community/src/actions.rs:8-13, PB-Q-community-04). */
function request(state: CommunitySearchState, page: number): { q?: string; page: number; pageLimit: number } {
  const { q } = state.query;
  return { ...(q === "" ? {} : { q }), page, pageLimit: SEARCH_PAGE_LIMIT };
}

async function searchMembers(state: CommunitySearchState, page: number, run: Run, client: Client): Promise<void> {
  const answer = orFail(await run(client.withAuth("user.public_user.SearchPublicUser", {}, request(state, page))));
  add(state.members, answer.users, answer.totalUserCount);
}

async function searchCircles(state: CommunitySearchState, page: number, run: Run, client: Client): Promise<void> {
  const answer = orFail(await run(client.withAuth("circle.Search", {}, request(state, page))));
  add(state.circles, answer.circles, answer.totalCircleCount);
}

export function search(state: CommunitySearchState): void {
  state.loader.load(
    loading(async (run, client) => {
      await run(Promise.all([searchMembers(state, 0, run, client), searchCircles(state, 0, run, client)]));
    }),
  );
}

/**
 * Legacy behavior: after a page with fewer than six items the same page is asked for again (search/actions.rs:29-45,
 * PB-Q-community-29).
 */
const nextPage = (results: Results<unknown>): number => Math.floor(results.items.get().length / SEARCH_PAGE_LIMIT);

export function loadMoreMembers(state: CommunitySearchState): void {
  state.loader.load(acting((run, client) => searchMembers(state, nextPage(state.members), run, client)));
}

export function loadMoreCircles(state: CommunitySearchState): void {
  state.loader.load(acting((run, client) => searchCircles(state, nextPage(state.circles), run, client)));
}
