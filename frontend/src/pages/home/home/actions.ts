// What the home page loads, and its searches (frontend/apps/crates/entry/home/src/home/actions.rs,
// home/search_results/search_results_section/actions/*.rs, components/src/asset_search_bar/actions.rs).
//
// Consumers: home. Cases: actions.test.ts.
import type { Client, SearchQueryParams } from "../../../contract/index";
import { event as trackEvent } from "../../../lib/analytics";
import { api } from "../../../lib/api";
import type { Run } from "../../../lib/async-loader";
import { getUser, isUserSet } from "../../../lib/auth";
import { handleCrash, panic, unwrapJi } from "../../../lib/crash";
import { getAgeRanges } from "../../../lib/metadata";
import { beforeNextFrame } from "../../../lib/request-animation-frame";
import { pushState } from "../../../lib/routes";
import { toastOnErr } from "../../../ui/toasts/toasts";
import { createSearchResults, searchQuery, setFromProfile, toQueryParams, type FoundPage, type Home, type HomeSearchSelected, type SearchResults, type SearchSection } from "./state";

const TODO_MESSAGE = "not yet implemented";
const STR_ALL_LANGUAGES = "All languages";

/** fetch_data: what the page needs when it opens, and the search of its URL. */
export function fetchData(state: Home): void {
  const opened = state.mode.get();
  state.loader.load(async (run, client) => {
    const count = fetchTotalCount(state, run, client);
    applyProfile(state);
    if (opened !== null) {
      await Promise.all([count, fill(opened, state, run, client)]);
      return;
    }
    // Legacy behavior: both are asked for signed out too, where no strip shows them
    // (frontend/apps/crates/entry/home/src/home/actions.rs:40-45, PB-Q-home-11).
    await Promise.all([count, fetchFeaturedPlaylists(state, run, client), fetchFeatured(state, run, client)]);
    if (!isUserSet()) return;
    await fetchLiked(state.liked, run, client);
    await fetchPlayed(state.played, run, client);
  });
}

/** Every search starts over; it also drops what the page is still loading (actions.rs, PB-Q-home-42). */
export function search(state: Home): void {
  state.loader.load((run, client) => {
    const results = createSearchResults(state.selected);
    state.mode.set(results);
    return fill(results, state, run, client);
  });
}

/** load_data of the search bar: the person whose assets are searched. */
export function loadSelectedUser(state: Home): void {
  const { userId } = state.selected;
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

// Legacy behavior: a strip whose request fails keeps its progress bar
// (frontend/apps/crates/entry/home/src/home/actions.rs:76-82, PB-Q-home-12).
async function fetchFeaturedPlaylists(state: Home, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("playlist.Featured", {})));
  if (answer.ok) state.featuredPlaylists.set(answer.value.playlists);
}

async function fetchFeatured(state: Home, run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.Featured", {})));
  if (answer.ok) state.featured.set(answer.value.jigs);
}

async function fetchLiked(liked: Home["liked"], run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.ListLiked", {})));
  if (answer.ok) liked.set(answer.value.jigs);
}

async function fetchPlayed(played: Home["played"], run: Run, client: Client): Promise<void> {
  const answer = toastOnErr(await run(client.withAuth("jig.ListPlayed", {})));
  if (answer.ok) played.set(answer.value.jigs);
}

/** search_async, once its results are on the page. */
async function fill(results: SearchResults, state: Home, run: Run, client: Client): Promise<void> {
  const { selected } = state;
  // Legacy behavior: a page opened on a search gets a second history entry, whose ids can be other ones
  // (frontend/apps/crates/entry/home/src/home/actions.rs:115, PB-Q-home-04).
  const params = toQueryParams(selected);
  pushState({ Home: { Search: params } });
  await Promise.all([results.jigs, results.resources, results.playlists].map((section) => loadItems(section, selected, run, client)));
  results.loading.set(false);
  await trackSearch(params, run);
}

async function trackSearch(params: SearchQueryParams, run: Run): Promise<void> {
  const ageRanges = await run(getAgeRanges());
  // Legacy behavior: an age that the metadata does not have is a crash
  // (frontend/apps/crates/entry/home/src/home/actions.rs:132, PB-Q-home-07).
  const ages = params.age_ranges.map((id) => unwrapJi(ageRanges.find((age) => age.id === id)).display_name);
  trackEvent("Search", { Query: params.q, Ages: ages.join(","), Language: params.language ?? STR_ALL_LANGUAGES });
}

/**
 * The next page of one section. The page keeps its scroll position while the section grows. Legacy behavior: web_sys reads
 * and writes it as an i32, so a fraction of a pixel is lost
 * (frontend/apps/crates/entry/home/src/home/search_results/search_results_section/actions/mod.rs:12-20,
 * PB-C2-home-see-more-whole-pixels).
 */
async function loadItems(section: SearchSection, selected: HomeSearchSelected, run: Run, client: Client): Promise<void> {
  const page = document.documentElement;
  const scrollTop = Math.trunc(page.scrollTop);
  const found = await fetchPage(section, selected, run, client);
  section.list.update((list) => [...list, ...found.assets]);
  section.total.set(found.total);
  section.nextPage += 1;
  await run(beforeNextFrame());
  page.scrollTop = scrollTop;
}

/**
 * Legacy behavior: any error of a search is a crash
 * (frontend/apps/crates/entry/home/src/home/search_results/search_results_section/actions/jig_actions.rs:15, PB-Q-home-06).
 */
async function fetchPage(section: SearchSection, selected: HomeSearchSelected, run: Run, client: Client): Promise<FoundPage> {
  const query = searchQuery(selected, section.nextPage);
  if (section.kind === "jig") {
    const answer = await run(client.withAuth("jig.Search", {}, query));
    if (!answer.ok) return panic(TODO_MESSAGE);
    return { assets: answer.value.jigs.map((jig) => ({ jig })), total: answer.value.totalJigCount };
  }
  if (section.kind === "playlist") {
    const answer = await run(client.withAuth("playlist.Search", {}, query));
    if (!answer.ok) return panic(TODO_MESSAGE);
    return { assets: answer.value.playlists.map((playlist) => ({ playlist })), total: answer.value.totalPlaylistCount };
  }
  const answer = await run(client.withAuth("resource.Search", {}, query));
  if (!answer.ok) return panic(TODO_MESSAGE);
  return { assets: answer.value.resources.map((resource) => ({ resource })), total: answer.value.totalResourceCount };
}

/**
 * "See more". Legacy behavior: it asks for what the search bar holds now, not for what the section was searched for
 * (frontend/apps/crates/entry/home/src/home/search_results/search_results_section/actions/jig_actions.rs:10, PB-Q-home-46).
 */
export function loadMore(section: SearchSection, selected: HomeSearchSelected): void {
  section.loader.load((run, client) => loadItems(section, selected, run, client));
}
