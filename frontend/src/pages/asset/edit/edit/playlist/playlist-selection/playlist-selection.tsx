// The playlist editor's landing page: a search for JIGs, whose cards are dragged to the sidebar
// (frontend/apps/crates/entry/asset/edit/src/edit/playlist/playlist_selection/dom.rs and
// elements/src/entry/asset/edit/selection/playlist-selection.ts). Consumer: ../../edit-main.tsx.
// Cases: playlist-selection.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { JigResponse } from "../../../../../../contract/index";
import { defaultJigPlayerOptions } from "../../../../../../lib/asset";
import { onCapture } from "../../../../../../lib/listen";
import { routedOnSettled } from "../../../../../../lib/routed";
import { AssetCard } from "../../../../../../ui/asset-card/asset-card";
import { AssetSearchBar } from "../../../../../../ui/asset-search-bar/asset-search-bar";
import { RatedToggle } from "../../../../../../ui/asset-search-bar/rated-toggle";
import { ButtonRect } from "../../../../../../ui/button-rect/button-rect";
import { HomeSearchResults } from "../../../../../../ui/home-search-results/home-search-results";
import { HomeSearchResultsSection } from "../../../../../../ui/home-search-results-section/home-search-results-section";
import { hostAttrs } from "../../../../../../ui/host";
import { MenuKebab } from "../../../../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../../../../ui/menu-line/menu-line";
import { PlayerPopup } from "../../../../../../ui/player-popup/player-popup";
import type { AssetEditState } from "../../state";
import { DraggedJig } from "./dragged-jig";
import styles from "./playlist-selection.module.css";
import { createPlaylistSelection, searchAnew, searchMore, startDrag, type PlaylistSelectionState } from "./state";

const STR_TITLE = "New Playlist";
const STR_SUBTITLE = "Search for JIGs or resources and drag them to your playlist journey";
const STR_LOAD_MORE = "See more";

export function PlaylistSelection(props: { editor: AssetEditState }): JSX.Element {
  const root = hostAttrs("AssetEditPlaylistSelection", styles["host"], () => ({ "data-slot": "main" }));
  const state = createPlaylistSelection(props.editor);
  const search = (): void => searchAnew(state);
  routedOnSettled(() => searchMore(state));
  return (
    <span {...root}>
      <h1 class={styles["title"]}>{STR_TITLE}</h1>
      <h3 class={styles["subtitle"]}>{STR_SUBTITLE}</h3>
      <AssetSearchBar selected={state.selected} onSearch={search} />
      <RatedToggle selected={state.selected} onSearch={search} slot="rated" />
      {/* Legacy behavior: isRated keeps its default, so a search without results suggests to select "All" also when
          that is selected (entry/asset/edit/src/edit/playlist/playlist_selection/dom.rs:50-53,
          PB-T108-playlist-suggests-all). */}
      <HomeSearchResults jigCount={state.totalJigCount.signal()} query={state.activeQuery.signal()} host={{ "data-slot": "results" }}>
        <HomeSearchResultsSection
          kind="jig"
          dense
          resultsCount={state.totalJigCount.signal()}
          loadMore={
            <Show when={state.results.signal().length < state.totalJigCount.signal()}>
              <ButtonRect
                color="blue"
                disabled={state.loader.isLoading()}
                host={{ "data-slot": "load-more", ref: onCapture("click", () => searchMore(state)) }}
              >
                {STR_LOAD_MORE}
              </ButtonRect>
            </Show>
          }
        >
          <For each={state.results.signal()}>{(jig) => <Result state={state} jig={jig} />}</For>
        </HomeSearchResultsSection>
      </HomeSearchResults>
      <Show when={state.drag.signal()} keyed>
        {(drag) => <DraggedJig state={state} drag={drag} />}
      </Show>
      <Show when={state.playJig.signal()} keyed>
        {(jig) => (
          <PlayerPopup
            assetId={{ jigId: jig.id }}
            playerOptions={{ Jig: defaultJigPlayerOptions() }}
            onClose={() => state.playJig.set(null)}
            host={{ "data-slot": "player" }}
          />
        )}
      </Show>
    </span>
  );
}

/** The element that a listener outside the card saw: a part given to the card, or the card for anything of its own. */
function reportedElement(event: PointerEvent, result: HTMLElement): Element {
  let reported: Element = result;
  let element = event.target instanceof Element ? event.target : null;
  while (element !== null && element !== result) {
    if (element.matches('[data-component="AssetCard"]')) return reported === result ? element : reported;
    if (element.matches("[data-slot]")) reported = element;
    element = element.parentElement;
  }
  return result;
}

function Result(props: { state: PlaylistSelectionState; jig: JigResponse }): JSX.Element {
  const { state, jig } = props;
  const isDragged = (): boolean => state.drag.signal()?.data.id === jig.id;
  return (
    <div
      data-slot="results"
      data-testid="playlistEditor.result"
      data-asset-id={jig.id}
      style={{
        cursor: "grab",
        "touch-action": "none",
        "user-select": "none",
        filter: isDragged() ? "grayscale(100%) opacity(0.5)" : "none",
      }}
      onPointerDown={(event) => {
        if (event.isPrimary) startDrag(state, jig, reportedElement(event, event.currentTarget), event.clientX, event.clientY);
      }}
    >
      <AssetCard
        asset={{ jig }}
        bottomIndicator="Author"
        dense
        menu={
          <MenuKebab host={{ "data-slot": "menu" }}>
            <MenuLine icon="jig-play" host={{ ref: onCapture("click", () => state.playJig.set(jig)) }} />
          </MenuKebab>
        }
      />
    </div>
  );
}
