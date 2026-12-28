// The image search: its query, its answer, and what the page shows of them (admin/src/images/search/state.rs).
// Consumers: search.tsx, actions.ts. Cases: search.test.tsx.
import type { ImageMetadata, ImageSearchResponse, RouteImageSearchQuery } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";
import { emptyQuery } from "../search-query";

const STR_FILTER_SHOW_ALL = "Show all";
const STR_FILTER_PUBLISHED = "Show published";
const STR_FILTER_SAVED = "Show saved";

export interface SearchState {
  /** Every set searches again, also with an equal query. */
  readonly query: Mutable<RouteImageSearchQuery>;
  readonly response: Mutable<ImageSearchResponse | null>;
  readonly loader: AsyncLoader;
  isFirstSearch: boolean;
}

export function createSearchState(query: RouteImageSearchQuery | null): SearchState {
  return { query: createMutable(query ?? emptyQuery()), response: createMutable<ImageSearchResponse | null>(null), loader: createAsyncLoader(), isFirstSearch: true };
}

export const imagesOf = (state: SearchState): ImageMetadata[] => (state.response.signal()?.images ?? []).map(({ metadata }) => metadata);

export function filterValue(state: SearchState): string {
  const published = state.query.signal().is_published;
  if (published === null) return STR_FILTER_SHOW_ALL;
  return published ? STR_FILTER_PUBLISHED : STR_FILTER_SAVED;
}
