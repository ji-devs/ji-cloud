// The state of the home page and of each search on it (frontend/apps/crates/entry/home/src/home/state/mod.rs,
// home/search_results/{state,search_results_section/state}.rs, components/src/asset_search_bar/state/search_state.rs).
//
// Owns: Home and SearchResults, and the search a URL stands for. Consumers: home, actions. Cases: actions.test.ts.
//
// The old state also made quick searches, news and testimonials that no page showed (home/state/mod.rs, PB-Q-home-02).
import type { AffiliationId, Asset, AssetId, CategoryId, JigResponse, JigSearchQuery, PlaylistResponse, PublicUser, SearchQueryParams, UserId, UserProfile } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { JIG_LANGUAGES } from "../../../lib/languages";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createSearchSelected, jigSearchQuery, type SearchSelected } from "../../../ui/asset-search-bar/search-selected";

/** What a search is for: what the bar shows, and what only the URL and the profile say. */
export interface HomeSearchSelected extends SearchSelected {
  readonly affiliations: Mutable<ReadonlySet<AffiliationId>>;
  readonly categories: Mutable<ReadonlySet<CategoryId>>;
  /** Only assets of this person; null for everybody's. */
  readonly userId: Mutable<UserId | null>;
}

/** The kinds a search finds. */
export type SearchKind = "jig" | "playlist" | "resource";

/** One page of found assets. */
export interface FoundPage {
  readonly assets: readonly Asset[];
  readonly total: number;
  readonly pages: number;
}

export interface SearchSection {
  readonly kind: SearchKind;
  /** Loads the pages after the first. */
  readonly loader: AsyncLoader;
  readonly list: Mutable<readonly Asset[]>;
  readonly total: Mutable<number>;
  nextPage: number;
  /** What was searched for, whatever the search bar holds now. */
  query: JigSearchQuery;
  /** Whether the server has more; its total can count more than it delivers. */
  readonly hasMore: Mutable<boolean>;
}

/** One search, from the click to the next search. */
export interface SearchResults {
  readonly loading: Mutable<boolean>;
  /** Something could not be loaded; the page says so where nothing else was found. */
  readonly failed: Mutable<boolean>;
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
  /** null until known. */
  readonly totalAssetsCount: Mutable<number | null>;
  /** The asset open in the player popup. */
  readonly playAsset: Mutable<AssetId | null>;
  /** The strips of a signed-in visitor; null until loaded, empty when that failed. */
  readonly featuredPlaylists: Mutable<readonly PlaylistResponse[] | null>;
  readonly featured: Mutable<readonly JigResponse[] | null>;
  readonly liked: Mutable<readonly JigResponse[] | null>;
  readonly played: Mutable<readonly JigResponse[] | null>;
}

/** What the search of a URL chooses. */
export function createHomeSearchSelected(params: SearchQueryParams | null): HomeSearchSelected {
  const selected = createSearchSelected();
  if (params !== null) {
    selected.ageRanges.set(new Set(params.age_ranges));
    // A language the site does not have finds nothing, and the bar would say "All languages".
    if (JIG_LANGUAGES.some(({ code }) => code === params.language)) selected.language.set(params.language);
    selected.query.set(params.q);
    selected.ratedOnly.set(params.is_rated ?? false);
  }
  return {
    ...selected,
    affiliations: createMutable<ReadonlySet<AffiliationId>>(new Set(params?.affiliations)),
    categories: createMutable<ReadonlySet<CategoryId>>(new Set(params?.categories)),
    userId: createMutable<UserId | null>(params?.user_id ?? null),
  };
}

/** The ages of the profile, where none are chosen. Its affiliations are not used: no control of the page would show them. */
export function setFromProfile(selected: HomeSearchSelected, profile: UserProfile): void {
  const { age_ranges: ageRanges = [] } = profile;
  if (ageRanges.length > 0 && selected.ageRanges.get().size === 0) selected.ageRanges.set(new Set(ageRanges));
}

export function toQueryParams(selected: HomeSearchSelected): SearchQueryParams {
  return {
    q: selected.query.get(),
    language: selected.language.get(),
    is_rated: selected.ratedOnly.get() ? true : null,
    user_id: selected.userId.get(),
    age_ranges: [...selected.ageRanges.get()],
    affiliations: [...selected.affiliations.get()],
    categories: [...selected.categories.get()],
  };
}

/** to_jig_search_request, and those of playlists and resources, which have the same fields. */
export function searchQuery(selected: HomeSearchSelected, page: number): JigSearchQuery {
  const affiliations = [...selected.affiliations.get()];
  const categories = [...selected.categories.get()];
  const userId = selected.userId.get();
  return {
    ...jigSearchQuery(selected, page),
    // The server gives nobody else but an admin anything more.
    privacyLevel: "public",
    blocked: false,
    ...(affiliations.length === 0 ? {} : { affiliations: affiliations.join(",") }),
    ...(categories.length === 0 ? {} : { categories: categories.join(",") }),
    ...(userId === null ? {} : { authorId: userId }),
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
    totalAssetsCount: createMutable<number | null>(null),
    playAsset: createMutable<AssetId | null>(null),
    featuredPlaylists: createMutable<readonly PlaylistResponse[] | null>(null),
    featured: createMutable<readonly JigResponse[] | null>(null),
    liked: createMutable<readonly JigResponse[] | null>(null),
    played: createMutable<readonly JigResponse[] | null>(null),
  };
}

function createSearchSection(kind: SearchKind): SearchSection {
  return { kind, loader: createAsyncLoader(), list: createMutable<readonly Asset[]>([]), total: createMutable(0), nextPage: 0, query: {}, hasMore: createMutable(false) };
}

export function createSearchResults(selected: HomeSearchSelected): SearchResults {
  return {
    loading: createMutable(true),
    failed: createMutable(false),
    query: selected.query.get(),
    ratedOnly: selected.ratedOnly.get(),
    jigs: createSearchSection("jig"),
    resources: createSearchSection("resource"),
    playlists: createSearchSection("playlist"),
  };
}
