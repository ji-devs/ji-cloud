// The search of members and circles, six at a time (frontend/apps/crates/entry/community/src/search/{state,actions}.rs).
//
// Consumers: community-search. Cases: community-search.test.tsx.
import type { Circle, CommunitySearchQuery, PublicUser } from "../../../contract/index";
import { createListing, type Listing } from "../listing";
import { orFail } from "../request-failed";

const SEARCH_PAGE_LIMIT = 6;

export interface CommunitySearchState {
  readonly query: CommunitySearchQuery;
  readonly members: Listing<PublicUser>;
  readonly circles: Listing<Circle>;
}

/** Starts the search. One without words finds everything. */
export function search(query: CommunitySearchQuery): CommunitySearchState {
  const words = query.q === "" ? {} : { q: query.q };
  const members = createListing<PublicUser>(SEARCH_PAGE_LIMIT, async (paging, run, client) => {
    const answer = orFail(await run(client.withAuth("user.public_user.SearchPublicUser", {}, { ...words, ...paging })));
    return { items: answer.users, total: answer.totalUserCount };
  });
  const circles = createListing<Circle>(SEARCH_PAGE_LIMIT, async (paging, run, client) => {
    const answer = orFail(await run(client.withAuth("circle.Search", {}, { ...words, ...paging })));
    return { items: answer.circles, total: answer.totalCircleCount };
  });
  members.load();
  circles.load();
  return { query, members, circles };
}
