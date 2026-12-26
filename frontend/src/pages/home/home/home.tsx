// The home page: the search bar, and below it the strips of a signed-in visitor and a page of the marketing site, or what a
// search found (frontend/apps/crates/entry/home/src/home/dom/{mod,search_section/mod}.rs).
//
// Consumers: pages/home/router. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { Asset, AssetId, SearchQueryParams } from "../../../contract/index";
import { defaultJigPlayerOptions, defaultPlayerOptionsFromId, type AssetPlayerOptions } from "../../../lib/asset";
import { getUserId, isUserSet } from "../../../lib/auth";
import { showChatWhile } from "../../../lib/chat";
import type { Mutable } from "../../../lib/mutable";
import { emitted, routedMemo, routedOnCleanup } from "../../../lib/routed";
import { aiCreatorAvailable, openAiCreator } from "../../../ui/ai-creator/ai-creator";
import { AiCreatorHomeButton } from "../../../ui/ai-creator/ai-creator-home-button";
import { AssetSearchBar } from "../../../ui/asset-search-bar/asset-search-bar";
import { PageFooter } from "../../../ui/page-footer/page-footer";
import { PageHeader } from "../../../ui/page-header/page-header";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { HeightIframe } from "../height-iframe";
import { fetchData, loadSelectedUser, search, searchEverybody } from "./actions";
import { HomeFull } from "./home-full";
import { HomeSearchSection } from "./home-search-section";
import { HomeStrip } from "./home-strip";
import { SearchResultsView } from "./search-results-view";
import { createHome, type Home as HomeState } from "./state";

const CONTENT_URL = "https://www.jewishinteractive.org/jigzi-home";
const CONTENT_LOGGED_IN_URL = "https://www.jewishinteractive.org/jigzi-home-logged-in";

export interface HomeProps {
  /** The search of the URL; undefined on the plain home page. Read once. */
  search?: SearchQueryParams | null | undefined;
}

export function Home(props: HomeProps): JSX.Element {
  const state = createHome(props.search);
  routedOnCleanup(() => state.loader.cancel());
  // In the order of the old tasks: the searches of the page go out before the public user and the question of the AI Creator.
  fetchData(state);
  loadSelectedUser(state);
  // Boxed: every search makes new results.
  const mode = routedMemo(() => ({ results: state.mode.signal() }));
  const isHome = routedMemo(() => state.mode.signal() === null);
  const playing = routedMemo(() => {
    const id = state.playAsset.signal();
    return id === null ? undefined : { id };
  });
  // It would lie over the results and the player's buttons.
  showChatWhile(() => state.mode.signal() === null && state.playAsset.signal() === null);
  // Only the start page has a place for it.
  const aiCreator = props.search === undefined ? aiCreatorAvailable() : undefined;
  return (
    <HomeFull>
      <PageHeader activePage={emitted(isHome) === true ? "home" : "content"} />
      <HomeSearchSection
        mode={emitted(isHome) === true ? "home" : "results"}
        resultsCount={state.totalAssetsCount.signal()}
        user={state.selected.userId.signal() === null ? "" : (state.selectedUser.signal()?.givenName ?? "")}
        onSearchEverybody={() => searchEverybody(state)}
        searchBar={<AssetSearchBar selected={state.selected} onSearch={() => search(state)} />}
        aiCreator={
          <Show when={aiCreator?.signal() === true}>
            <AiCreatorHomeButton onOpen={openAiCreator} host={{ "data-slot": "ai-creator" }} />
          </Show>
        }
      />
      <Show when={emitted(isHome) === true && isUserSet()}>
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
