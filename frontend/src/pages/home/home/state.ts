// The state of the home page and of each search on it (frontend/apps/crates/entry/home/src/home/state/mod.rs,
// home/search_results/{state,search_results_section/state}.rs, components/src/asset_search_bar/state/search_state.rs).
//
// Owns: Home and SearchResults, and the search a URL stands for. Consumers: home, actions. Cases: actions.test.ts.
//
// The old state also made quick searches, news and testimonials that no page showed (home/state/mod.rs, PB-Q-home-02).
import type { AffiliationId, Asset, AssetId, CategoryId, JigResponse, JigSearchQuery, PlaylistResponse, PublicUser, SearchQueryParams, UserId, UserProfile } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createSearchSelected, jigSearchQuery, type SearchSelected } from "../../../ui/asset-search-bar/search-selected";

/** What a search is for: what the bar shows, and what only the URL and the profile say. */
export interface HomeSearchSelected extends SearchSelected {
  readonly affiliations: Mutable<ReadonlySet<AffiliationId>>;
  readonly categories: Mutable<ReadonlySet<CategoryId>>;
  /**
   * Only assets of this person. Legacy behavior: nothing on the page clears it
   * (frontend/apps/crates/components/src/asset_search_bar/state/search_state.rs:64, PB-Q-home-47).
   */
  readonly userId: UserId | null;
}

/** The kinds a search finds. */
export type SearchKind = "jig" | "playlist" | "resource";

/** One page of found assets. */
export interface FoundPage {
  readonly assets: readonly Asset[];
  readonly total: number;
}

export interface SearchSection {
  readonly kind: SearchKind;
  /** Loads the pages after the first. */
  readonly loader: AsyncLoader;
  readonly list: Mutable<readonly Asset[]>;
  readonly total: Mutable<number>;
  nextPage: number;
}

/** One search, from the click to the next search. */
export interface SearchResults {
  readonly loading: Mutable<boolean>;
  /** As searched for, whatever is typed later. */
  readonly query: string;
  readonly ratedOnly: boolean;
  readonly jigs: SearchSection;
  readonly resources: SearchSection;
  readonly playlists: SearchSection;
}

export interface Home {
  readonly loader: AsyncLoader;
  /** null on the home page, before the first search. */
  readonly mode: Mutable<SearchResults | null>;
  readonly selected: HomeSearchSelected;
  /** The person whose assets are searched, once loaded. */
  readonly selectedUser: Mutable<PublicUser | null>;
  readonly totalAssetsCount: Mutable<number>;
  /** The asset open in the player popup. */
  readonly playAsset: Mutable<AssetId | null>;
  /** The strips of a signed-in visitor; null until loaded. */
  readonly featuredPlaylists: Mutable<readonly PlaylistResponse[] | null>;
  readonly featured: Mutable<readonly JigResponse[] | null>;
  readonly liked: Mutable<readonly JigResponse[] | null>;
  readonly played: Mutable<readonly JigResponse[] | null>;
}

/**
 * SearchSelected::from_query_params. Legacy behavior: the language of the URL is dropped
 * (frontend/apps/crates/components/src/asset_search_bar/state/search_state.rs:60, PB-Q-home-03).
 */
export function createHomeSearchSelected(params: SearchQueryParams | null): HomeSearchSelected {
  const selected = createSearchSelected();
  if (params !== null) {
    selected.ageRanges.set(new Set(params.age_ranges));
    selected.query.set(params.q);
    selected.ratedOnly.set(params.is_rated ?? false);
  }
  return {
    ...selected,
    affiliations: createMutable<ReadonlySet<AffiliationId>>(new Set(params?.affiliations)),
    categories: createMutable<ReadonlySet<CategoryId>>(new Set(params?.categories)),
    userId: params?.user_id ?? null,
  };
}

/**
 * set_from_profile. Legacy behavior: the affiliations of the profile replace those of the URL, while its ages count only
 * when none are chosen (frontend/apps/crates/components/src/asset_search_bar/state/search_state.rs:41-52, PB-Q-home-08).
 */
export function setFromProfile(selected: HomeSearchSelected, profile: UserProfile): void {
  const { affiliations = [], age_ranges: ageRanges = [] } = profile;
  if (affiliations.length > 0) selected.affiliations.set(new Set(affiliations));
  if (ageRanges.length > 0 && selected.ageRanges.get().size === 0) selected.ageRanges.set(new Set(ageRanges));
}

export function toQueryParams(selected: HomeSearchSelected): SearchQueryParams {
  return {
    q: selected.query.get(),
    language: selected.language.get(),
    is_rated: selected.ratedOnly.get() ? true : null,
    user_id: selected.userId,
    age_ranges: [...selected.ageRanges.get()],
    affiliations: [...selected.affiliations.get()],
    categories: [...selected.categories.get()],
  };
}

/** to_jig_search_request, and those of playlists and resources, which have the same fields. */
export function searchQuery(selected: HomeSearchSelected, page: number): JigSearchQuery {
  const affiliations = [...selected.affiliations.get()];
  const categories = [...selected.categories.get()];
  return {
    ...jigSearchQuery(selected, page),
    ...(affiliations.length === 0 ? {} : { affiliations: affiliations.join(",") }),
    ...(categories.length === 0 ? {} : { categories: categories.join(",") }),
    ...(selected.userId === null ? {} : { authorId: selected.userId }),
  };
}

/**
 * `params`: the search of the URL; undefined on the plain home page. A page that opens on a search has its results from the
 * start, so that nothing of the home page (its two frames) is made first: the old search began before the page was drawn.
 */
export function createHome(params: SearchQueryParams | null | undefined): Home {
  const selected = createHomeSearchSelected(params ?? null);
  return {
    loader: createAsyncLoader(),
    mode: createMutable<SearchResults | null>(params === undefined ? null : createSearchResults(selected)),
    selected,
    selectedUser: createMutable<PublicUser | null>(null),
    totalAssetsCount: createMutable(0),
    playAsset: createMutable<AssetId | null>(null),
    featuredPlaylists: createMutable<readonly PlaylistResponse[] | null>(null),
    featured: createMutable<readonly JigResponse[] | null>(null),
    liked: createMutable<readonly JigResponse[] | null>(null),
    played: createMutable<readonly JigResponse[] | null>(null),
  };
}

function createSearchSection(kind: SearchKind): SearchSection {
  return { kind, loader: createAsyncLoader(), list: createMutable<readonly Asset[]>([]), total: createMutable(0), nextPage: 0 };
}

export function createSearchResults(selected: HomeSearchSelected): SearchResults {
  return {
    loading: createMutable(true),
    query: selected.query.get(),
    ratedOnly: selected.ratedOnly.get(),
    jigs: createSearchSection("jig"),
    resources: createSearchSection("resource"),
    playlists: createSearchSection("playlist"),
  };
}
