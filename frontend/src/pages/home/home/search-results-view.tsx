// What a search found, one section per type (frontend/apps/crates/entry/home/src/home/search_results/dom.rs).
//
// Consumers: home. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { RatedToggle } from "../../../ui/asset-search-bar/rated-toggle";
import { HomeSearchResults } from "../../../ui/home-search-results/home-search-results";
import { search } from "./actions";
import { SearchResultsSection } from "./search-results-section";
import type { Home, SearchResults, SearchSection } from "./state";

export interface SearchResultsViewProps {
  /** Both are read once: every search makes a new view. */
  state: Home;
  results: SearchResults;
}

export function SearchResultsView(props: SearchResultsViewProps): JSX.Element {
  const { state, results } = props;
  // Nothing shows until all three requests have ended.
  const section = (found: SearchSection): JSX.Element => (
    <Show when={!results.loading.signal() && found.total.signal() > 0}>
      <SearchResultsSection state={state} section={found} />
    </Show>
  );
  return (
    <HomeSearchResults
      loading={results.loading.signal()}
      failed={results.failed.signal()}
      query={results.query}
      isRated={results.ratedOnly}
      jigCount={results.jigs.total.signal()}
      playlistCount={results.playlists.total.signal()}
      resourceCount={results.resources.total.signal()}
      rated={<RatedToggle selected={state.selected} onSearch={() => search(state)} slot="rated" />}
    >
      {section(results.playlists)}
      {section(results.jigs)}
      {section(results.resources)}
    </HomeSearchResults>
  );
}
