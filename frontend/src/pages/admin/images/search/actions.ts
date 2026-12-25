// Runs a search and puts it into the address bar (admin/src/images/search/actions.rs and the listeners of dom.rs).
// Consumer: search.tsx. Cases: search.test.tsx.
import type { RouteImageSearchQuery } from "../../../../contract/index";
import { panic, unwrapJi } from "../../../../lib/crash";
import { pushState, replaceAddress } from "../../../../lib/routes";
import { toSearchRequest } from "../search-query";
import type { SearchState } from "./state";

const U32_MAX = 4_294_967_295;

export function search(state: SearchState, query: RouteImageSearchQuery): void {
  state.loader.load(async (run, client) => {
    // The page's own first search is the one of the address it was opened with.
    const showAddress = state.isFirstSearch ? replaceAddress : pushState;
    state.isFirstSearch = false;
    showAddress({ Admin: { ImageSearch: query } });
    const answer = await run(client.withAuth("image.Search", {}, toSearchRequest(query)));
    // Legacy behavior: a failed search is a crash (search/actions.rs:21-23, PB-Q-admin-media-06).
    if (!answer.ok) panic("not yet implemented");
    state.response.set(answer.value);
  });
}

export function searchText(state: SearchState, q: string): void {
  state.query.update((query) => ({ ...query, q, page: null }));
}

/** null: all images; true: the published ones; false: the others. */
export function filterPublished(state: SearchState, isPublished: boolean | null): void {
  state.query.update((query) => ({ ...query, is_published: isPublished, page: null }));
}

/** Legacy behavior: a page typed as "1.5" is a crash (search/dom.rs:101, PB-Q-admin-media-08). */
export function goToPage(state: SearchState, text: string): void {
  const page = /^\+?\d+$/.test(text) && Number(text) <= U32_MAX ? Number(text) : null;
  const wanted = unwrapJi(page);
  state.query.update((query) => ({ ...query, page: wanted - 1 }));
}
