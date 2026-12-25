// The found assets of one type and the ways to more of them
// (frontend/apps/crates/entry/home/src/home/search_results/search_results_section/dom.rs).
//
// Consumers: search-results-view. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { getUserId } from "../../../lib/auth";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { assetId } from "../../../ui/asset-card/asset-fields";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { HomeSearchResultsSection } from "../../../ui/home-search-results-section/home-search-results-section";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { loadMore } from "./actions";
import { ASSET_TYPE_DISPLAY_NAME } from "./card-actions";
import { FlippableAssetCard } from "./flippable-asset-card";
import type { Home, SearchSection } from "./state";

const STR_SEE_MORE = "See more";

export interface SearchResultsSectionProps {
  /** Both are read once. */
  state: Home;
  section: SearchSection;
}

export function SearchResultsSection(props: SearchResultsSectionProps): JSX.Element {
  const { state, section } = props;
  const userId = getUserId();
  // Boxed: both buttons are made anew whenever the list or the total was set.
  // Legacy behavior: they stay when the pages hold fewer assets than the total says
  // (frontend/apps/crates/entry/home/src/home/search_results/search_results_section/state.rs:39-46, PB-Q-home-36).
  const more = routedMemo(() => (section.list.signal().length === section.total.signal() ? undefined : { load: () => loadMore(section, state.selected) }));
  return (
    <HomeSearchResultsSection
      kind={section.kind}
      mobileRow
      resultsCount={section.total.signal()}
      pagination={
        <Show when={emitted(more)} keyed>
          {({ load }) => <MoreTile section={section} onLoad={load} />}
        </Show>
      }
      loadMore={
        <Show when={emitted(more)} keyed>
          {({ load }) => (
            <ButtonRect color="blue" kind="filled" disabled={section.loader.isLoading()} host={{ "data-slot": "load-more", ref: onCapture("click", load) }}>
              {STR_SEE_MORE}
            </ButtonRect>
          )}
        </Show>
      }
      host={{ "data-slot": "sections" }}
    >
      <For each={section.list.signal()}>
        {(asset) => <FlippableAssetCard asset={asset} userId={userId} onPlay={() => state.playAsset.set(assetId(asset))} />}
      </For>
    </HomeSearchResultsSection>
  );
}

/** The last item of the row on a phone. */
function MoreTile(props: { section: SearchSection; onLoad: () => void }): JSX.Element {
  const label = `See more ${ASSET_TYPE_DISPLAY_NAME[props.section.kind]}s`;
  return (
    <button
      data-slot="pagination"
      type="button"
      aria-label={label}
      title={label}
      disabled={props.section.loader.isLoading()}
      ref={onCapture("click", () => props.onLoad())}
    >
      <ImgUi
        path="module/_common/play/play-active.svg"
        host={{
          "aria-hidden": "true",
          style: {
            display: "block",
            "box-sizing": "content-box",
            width: "24px",
            height: "24px",
            "object-fit": "contain",
            padding: "12px",
            "border-radius": "50%",
            "background-color": "var(--main-blue)",
          },
        }}
      />
      {STR_SEE_MORE}
    </button>
  );
}
