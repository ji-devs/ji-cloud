// The search for assets to feature (frontend/apps/crates/entry/admin/src/featured_assets/dom.rs:196-291).
// Consumers: featured-assets.tsx. Cases: featured-assets.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { AssetSearchBar } from "../../../ui/asset-search-bar/asset-search-bar";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { HomeSearchResults } from "../../../ui/home-search-results/home-search-results";
import { HomeSearchResultsSection } from "../../../ui/home-search-results-section/home-search-results-section";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { searchAnew, searchMore } from "./actions";
import { DraggedAsset } from "./dragged-asset";
import styles from "./featured-assets.module.css";
import { SearchResult } from "./search-result";
import type { FeaturedState } from "./state";

const STR_LOAD_MORE = "See more";

export interface FeaturedSearchProps {
  /** Read once. */
  state: FeaturedState;
}

export function FeaturedSearch(props: FeaturedSearchProps): JSX.Element {
  const { state } = props;
  const count = (): number => state.totalCount.signal();
  // Boxed: the button is a new one after each search, as all_loaded_signal was not deduplicated.
  const more = routedMemo<{ readonly isAllLoaded: boolean }>(() => ({ isAllLoaded: state.searchResults.signal().length >= state.totalCount.signal() }));
  return (
    <div class={styles["search"]}>
      <AssetSearchBar selected={state.selected} onSearch={() => searchAnew(state)} />
      <HomeSearchResults
        jigCount={state.kind === "Jigs" ? count() : undefined}
        playlistCount={state.kind === "Playlists" ? count() : undefined}
        query={state.activeQuery.signal()}
      >
        <HomeSearchResultsSection
          kind={state.kind === "Jigs" ? "jig" : "playlist"}
          dense
          resultsCount={count()}
          loadMore={
            <Show when={emitted(more)} keyed>
              {({ isAllLoaded }) =>
                isAllLoaded ? undefined : (
                  <ButtonRect color="blue" disabled={state.loader.isLoading()} host={{ "data-slot": "load-more", ref: onCapture("click", () => searchMore(state)) }}>
                    {STR_LOAD_MORE}
                  </ButtonRect>
                )
              }
            </Show>
          }
        >
          <For each={state.searchResults.signal()}>{(asset) => <SearchResult state={state} asset={asset} />}</For>
        </HomeSearchResultsSection>
      </HomeSearchResults>
      <Show when={state.drag.signal()} keyed>
        {(drag) => <DraggedAsset state={state} drag={drag} />}
      </Show>
      <Show when={state.playAsset.signal()} keyed>
        {(assetId) => <PlayerPopup assetId={assetId} onClose={() => state.playAsset.set(null)} />}
      </Show>
    </div>
  );
}
