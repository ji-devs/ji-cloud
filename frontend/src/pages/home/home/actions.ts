// What the home page loads, and its searches (frontend/apps/crates/entry/home/src/home/actions.rs,
// home/search_results/search_results_section/actions/*.rs, components/src/asset_search_bar/actions.rs).
//
// Consumers: home. Cases: actions.test.ts.
import type { Client, EmptyError, FetchError, Result, SearchQueryParams } from "../../../contract/index";
import { event as trackEvent } from "../../../lib/analytics";
import { api } from "../../../lib/api";
import type { Run } from "../../../lib/async-loader";
import { getUser, isUserSet } from "../../../lib/auth";
import { handleCrash } from "../../../lib/crash";
import { getAgeRanges } from "../../../lib/metadata";
import { beforeNextFrame } from "../../../lib/request-animation-frame";
import { pushState, replaceAddress, routeToString } from "../../../lib/routes";
import { toastOnErr } from "../../../ui/toasts/toasts";
import { createSearchResults, searchQuery, setFromProfile, toQueryParams, type FoundPage, type Home, type HomeSearchSelected, type SearchResults, type SearchSection } from "./state";

const STR_ALL_LANGUAGES = "All languages";

/** fetch_data: what the page needs when it opens, and the search of its URL. */
export function fetchData(state: Home): void {
  const opened = state.mode.get();
  state.loader.load(async (run, client) => {
    if (opened !== null) {
      await dropUnknownAges(state.selected, run);
      const params = toQueryParams(state.selected);
      replaceAddress({ Home: { Search: params } });
      await fill(opened, params, state, run, client);
      return;
    }
    applyProfile(state);
    const count = fetchTotalCount(state, run, client);
    if (!isUserSet()) return count;
    await Promise.all([count, fetchFeaturedPlaylists(state, run, client), fetchFeatured(state, run, client)]);
    await fetchLiked(state.liked, run, client);
    await fetchPlayed(state.played, run, client);
  });
}

/** An age of the URL that does not exist would limit the search without being shown. */
async function dropUnknownAges({ ageRanges }: HomeSearchSelected, run: Run): Promise<void> {
  const chosen = [...ageRanges.get()];
  if (chosen.length === 0) return;
  const known = await run(getAgeRanges());
  const found = chosen.filter((id) => known.some((age) => age.id === id));
  if (found.length < chosen.length) ageRanges.set(new Set(found));
}

/** Every search starts over; it also drops what the page is still loading. */
export function search(state: Home): void {
  state.loader.load((run, client) => {
    const results = createSearchResults(state.selected);
    state.mode.set(results);
    const params = toQueryParams(state.selected);
    const route = { Home: { Search: params } };
    // The same search again is the same page of the history.
    if (routeToString(route) !== `${window.location.pathname}${window.location.search}`) pushState(route);
    return fill(results, params, state, run, client);
  });
}

/** Searches the assets of everybody again. */
export function searchEverybody(state: Home): void {
  state.selected.userId.set(null);
  search(state);
}

/** load_data of the search bar: the person whose assets are searched. */
export function loadSelectedUser(state: Home): void {
  const userId = state.selected.userId.get();
  if (userId === null) return;
  const load = async (): Promise<void> => {
    const user = toastOnErr(await api.withAuth("user.public_user.Get", { user_id: userId }));
    if (user.ok) state.selectedUser.set(user.value);
  };
  // spawn_local: it starts in a microtask, after the tasks before it.
  void Promise.resolve().then(load).then(undefined, handleCrash);
}

async function fetchTotalCount(state: Home, run: Run, client: Client): Promise<void> {
  const answer = await run(client.noAuth("jig.Count", {}));
  if (answer.ok) state.totalAssetsCount.set(answer.value.totalCount);
}

function applyProfile(state: Home): void {
  const profile = getUser();
  if (profile !== null) setFromProfile(state.selected, profile);
}

// A strip that cannot be loaded says so once and is not shown.
async function fetchFeaturedPlaylists(state: Home, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("playlist.Featured", {})));
  state.featuredPlaylists.set(answer.ok ? answer.value.playlists : []);
}

async function fetchFeatured(state: Home, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.Featured", {})));
  state.featured.set(answer.ok ? answer.value.jigs : []);
}

async function fetchLiked(liked: Home["liked"], run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.ListLiked", {})));
  liked.set(answer.ok ? answer.value.jigs : []);
}

async function fetchPlayed(played: Home["played"], run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.ListPlayed", {})));
  played.set(answer.ok ? answer.value.jigs : []);
}

/** Loads the first page of every kind. */
async function fill(results: SearchResults, params: SearchQueryParams, state: Home, run: Run, client: Client): Promise<void> {
  const query = searchQuery(state.selected, 0);
  const answers = await Promise.all([results.jigs, results.resources, results.playlists].map((section) => {
    section.query = query;
    return loadItems(section, run, client);
  }));
  // One message is enough, whatever failed.
  const failed = answers.filter((answer) => !answer.ok);
  if (failed[0] !== undefined) toastOnErr(failed[0]);
  results.failed.set(failed.length > 0);
  results.loading.set(false);
  await trackSearch(params, run);
}

async function trackSearch(params: SearchQueryParams, run: Run): Promise<void> {
  const ageRanges = await run(getAgeRanges());
  const ages = ageRanges.filter((age) => params.age_ranges.includes(age.id)).map((age) => age.display_name);
  trackEvent("Search", { Query: params.q, Ages: ages.join(","), Language: params.language ?? STR_ALL_LANGUAGES });
}

type Found = Result<FoundPage, FetchError<EmptyError>>;

/** The next page of one section. The page keeps its scroll position while the section grows. */
async function loadItems(section: SearchSection, run: Run, client: Client): Promise<Found> {
  const page = document.documentElement;
  const { scrollTop } = page;
  const found = await fetchPage(section, run, client);
  if (!found.ok) return found;
  const { assets, total, pages } = found.value;
  section.list.update((list) => [...list, ...assets]);
  section.total.set(total);
  section.nextPage += 1;
  section.hasMore.set(assets.length > 0 && section.nextPage < pages);
  await run(beforeNextFrame());
  page.scrollTop = scrollTop;
  return found;
}

async function fetchPage(section: SearchSection, run: Run, client: Client): Promise<Found> {
  const query = { ...section.query, page: section.nextPage };
  if (section.kind === "jig") {
    const answer = await run(client.withAuth("jig.Search", {}, query));
    return answer.ok ? { ok: true, value: { assets: answer.value.jigs.map((jig) => ({ jig })), total: answer.value.totalJigCount, pages: answer.value.pages } } : answer;
  }
  if (section.kind === "playlist") {
    const answer = await run(client.withAuth("playlist.Search", {}, query));
    return answer.ok ? { ok: true, value: { assets: answer.value.playlists.map((playlist) => ({ playlist })), total: answer.value.totalPlaylistCount, pages: answer.value.pages } } : answer;
  }
  const answer = await run(client.withAuth("resource.Search", {}, query));
  return answer.ok ? { ok: true, value: { assets: answer.value.resources.map((resource) => ({ resource })), total: answer.value.totalResourceCount, pages: answer.value.pages } } : answer;
}

/** "See more": the next page of what the section was searched for. */
export function loadMore(section: SearchSection): void {
  section.loader.load(async (run, client) => {
    toastOnErr(await loadItems(section, run, client));
  });
}
