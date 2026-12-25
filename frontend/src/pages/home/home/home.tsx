// The home page: the search bar, and below it the strips of a signed-in visitor and a page of the marketing site, or what a
// search found (frontend/apps/crates/entry/home/src/home/dom/{mod,search_section/mod}.rs).
//
// Consumers: pages/home/router. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Asset, AssetId, SearchQueryParams } from "../../../contract/index";
import { defaultJigPlayerOptions, defaultPlayerOptionsFromId, type AssetPlayerOptions } from "../../../lib/asset";
import { getUserId, isUserSet } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { emitted, routedMemo } from "../../../lib/routed";
import { aiCreatorAvailable, openAiCreator } from "../../../ui/ai-creator/ai-creator";
import { AiCreatorHomeButton } from "../../../ui/ai-creator/ai-creator-home-button";
import { AssetSearchBar } from "../../../ui/asset-search-bar/asset-search-bar";
import { PageFooter } from "../../../ui/page-footer/page-footer";
import { PageHeader } from "../../../ui/page-header/page-header";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { HeightIframe } from "../height-iframe";
import { fetchData, loadSelectedUser, search } from "./actions";
import { HomeFull } from "./home-full";
import { HomeSearchSection } from "./home-search-section";
import { HomeStrip } from "./home-strip";
import { createSearchFocus } from "./search-focus";
import { SearchResultsView } from "./search-results-view";
import { createHome, type Home as HomeState } from "./state";

const WIX_URL = "https://corinne4371.wixstudio.io/basic/blank";
const CONTENT_URL = "https://www.jewishinteractive.org/jigzi-home";
const CONTENT_LOGGED_IN_URL = "https://www.jewishinteractive.org/jigzi-home-logged-in";

export interface HomeProps {
  /** The search of the URL; undefined on the plain home page. Read once. */
  search?: SearchQueryParams | null | undefined;
}

export function Home(props: HomeProps): JSX.Element {
  const state = createHome(props.search);
  // In the order of the old tasks: the searches of the page go out before the public user and the question of the AI Creator.
  fetchData(state);
  loadSelectedUser(state);
  // Boxed: every search makes a new header and new results (PB-Q-home-14, PB-Q-home-45).
  const mode = routedMemo(() => ({ results: state.mode.signal() }));
  const isHome = (): boolean => state.mode.signal() === null;
  const playing = routedMemo(() => {
    const id = state.playAsset.signal();
    return id === null ? undefined : { id };
  });
  const aiCreator = aiCreatorAvailable();
  const searchFocus = createSearchFocus();
  const searchFromBar = (): void => {
    const wasHome = state.mode.get() === null;
    search(state);
    if (wasHome) searchFocus.onBarMoved();
  };
  return (
    <HomeFull>
      <Show when={emitted(mode)} keyed>
        {({ results }) => <PageHeader activePage={results === null ? "home" : "content"} />}
      </Show>
      <HomeSearchSection
        mode={isHome() ? "home" : "results"}
        resultsCount={state.totalAssetsCount.signal()}
        user={state.selectedUser.signal()?.givenName ?? ""}
        isFocusLost={searchFocus.isLost()}
        host={{ ref: onCapture("focusin", searchFocus.onFocusIn) }}
        searchBar={<AssetSearchBar selected={state.selected} onSearch={searchFromBar} />}
        aiCreator={
          <Show when={aiCreator.signal()}>
            <AiCreatorHomeButton onOpen={openAiCreator} host={{ "data-slot": "ai-creator" }} />
          </Show>
        }
      />
      {/* Legacy behavior: the element of this and of the box below was never defined, so they are plain boxes
          (frontend/apps/crates/entry/home/src/home/dom/mod.rs:37-69). The frame is an empty page of 200 pixels (PB-Q-home-41). */}
      <span>
        <Show when={isHome()}>
          <iframe src={WIX_URL} style={{ width: "100%", height: "200px", border: "0" }} />
        </Show>
      </span>
      <Show when={isHome() && isUserSet()}>
        <Strips state={state} />
      </Show>
      <span style={{ display: "block", "margin-top": "32px" }}>
        <Show when={emitted(mode)} keyed>
          {({ results }) =>
            results === null ? (
              <HeightIframe src={getUserId() === null ? CONTENT_URL : CONTENT_LOGGED_IN_URL} />
            ) : (
              <SearchResultsView state={state} results={results} />
            )
          }
        </Show>
      </span>
      <PageFooter />
      <Show when={emitted(playing)} keyed>
        {({ id }) => <PlayerPopup assetId={id} playerOptions={playerOptions(id)} onClose={() => state.playAsset.set(null)} />}
      </Show>
    </HomeFull>
  );
}

/** new_default_player_options_with_jig_quota */
function playerOptions(id: AssetId): AssetPlayerOptions {
  return "jigId" in id ? { Jig: { ...defaultJigPlayerOptions(), quota: true } } : defaultPlayerOptionsFromId(id);
}

function Strips(props: { state: HomeState }): JSX.Element {
  const { state } = props;
  const play = (id: AssetId): void => state.playAsset.set(id);
  function assetsOf<T>(list: Mutable<readonly T[] | null>, toAsset: (item: T) => Asset): readonly Asset[] | null {
    return list.signal()?.map(toAsset) ?? null;
  }
  return (
    <>
      <HomeStrip heading="Top Playlists" icon="trending" assets={assetsOf(state.featuredPlaylists, (playlist) => ({ playlist }))} onPlay={play} />
      <HomeStrip heading="Top JIGs" icon="featured" assets={assetsOf(state.featured, (jig) => ({ jig }))} onPlay={play} />
      <HomeStrip heading="My likes" icon="liked" assets={assetsOf(state.liked, (jig) => ({ jig }))} onPlay={play} />
      <HomeStrip heading="Recently played" icon="played" assets={assetsOf(state.played, (jig) => ({ jig }))} onPlay={play} />
    </>
  );
}
