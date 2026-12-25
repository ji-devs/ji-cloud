// Runs a search and puts it into the address bar (admin/src/images/search/actions.rs and the listeners of dom.rs).
// Consumer: search.tsx. Cases: search.test.tsx.
import type { RouteImageSearchQuery } from "../../../../contract/index";
import { pushState, replaceAddress } from "../../../../lib/routes";
import { toastOnErr } from "../../../../ui/toasts/toasts";
import { toSearchRequest, withoutHiddenLimits } from "../search-query";
import type { SearchState } from "./state";

export function search(state: SearchState, query: RouteImageSearchQuery): void {
  state.loader.load(async (run, client) => {
    // The page's own first search is the one of the address it was opened with.
    const showAddress = state.isFirstSearch ? replaceAddress : pushState;
    state.isFirstSearch = false;
    showAddress({ Admin: { ImageSearch: query } });
    const answer = toastOnErr(await run(client.withAuth("image.Search", {}, toSearchRequest(query))));
    // After a failure nothing is known: pictures of another search would not belong to these words.
    state.response.set(answer.ok ? answer.value : null);
  });
}

export function searchText(state: SearchState, q: string): void {
  state.query.update((query) => ({ ...query, q, page: null }));
}

/** null: all images; true: the published ones; false: the others. */
export function filterPublished(state: SearchState, isPublished: boolean | null): void {
  state.query.update((query) => ({ ...query, is_published: isPublished, page: null }));
}

/** `page` counts from 1. */
export function goToPage(state: SearchState, page: number): void {
  state.query.update((query) => ({ ...query, page: page - 1 }));
}

export function clearHiddenLimits(state: SearchState): void {
  state.query.update((query) => ({ ...withoutHiddenLimits(query), page: null }));
}
