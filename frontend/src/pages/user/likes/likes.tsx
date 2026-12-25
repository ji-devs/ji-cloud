// The page of the assets a user has liked (frontend/apps/crates/entry/user/src/likes).
//
// Consumers: pages/user/router.tsx. Cases: likes.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Asset } from "../../../contract/index";
import { getLink } from "../../../lib/asset";
import { onCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { assetId } from "../../../ui/asset-card/asset-fields";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { HomeSearchResultsSection } from "../../../ui/home-search-results-section/home-search-results-section";
import { MenuKebab } from "../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../ui/menu-line/menu-line";
import { PageHeader } from "../../../ui/page-header/page-header";
import { PlayerPopup } from "../../../ui/player-popup/player-popup";
import { loadData, loadMore, unlike } from "./actions";
import styles from "./likes.module.css";
import { createLikesState, type LikedSectionState, type LikesState } from "./state";

const STR_TITLE = "My likes";
const STR_SEE_MORE = "See more";

export function LikesPage(): JSX.Element {
  const state = createLikesState();
  loadData(state);
  return (
    <div data-component="Likes">
      <PageHeader />
      <h1 class={styles["title"]}>{STR_TITLE}</h1>
      <LikedSection state={state} section={state.playlists} />
      <LikedSection state={state} section={state.jigs} />
      <LikedSection state={state} section={state.resources} />
      <Show when={state.playAsset.signal()} keyed>
        {(asset) => <PlayerPopup assetId={asset} onClose={() => state.playAsset.set(null)} />}
      </Show>
    </div>
  );
}

function LikedSection(props: { readonly state: LikesState; readonly section: LikedSectionState }): JSX.Element {
  const { state, section } = props;
  // Boxed: the button is made anew whenever the list or the total was set.
  const more = routedMemo(() => (section.list.signal().length === section.total.signal() ? undefined : { load: () => loadMore(section) }));
  return (
    <HomeSearchResultsSection
      kind={section.kind}
      resultsCount={section.total.signal()}
      loadMore={
        <Show when={emitted(more)} keyed>
          {({ load }) => (
            <ButtonRect color="blue" disabled={section.loader.isLoading()} host={{ "data-slot": "load-more", ref: onCapture("click", load) }}>
              {STR_SEE_MORE}
            </ButtonRect>
          )}
        </Show>
      }
      host={{ "data-slot": "sections" }}
    >
      <For each={section.list.signal()}>{(asset) => <LikedCard state={state} section={section} asset={asset} />}</For>
    </HomeSearchResultsSection>
  );
}

interface LikedCardProps {
  readonly state: LikesState;
  readonly section: LikedSectionState;
  readonly asset: Asset;
}

/**
 * Opens the player, or a resource's first file in a new tab.
 * Legacy behavior: a resource without a file does nothing (liked_section/dom.rs:26-33, PB-Q-user-account-32).
 */
function LikedCard(props: LikedCardProps): JSX.Element {
  const { state, section, asset } = props;
  const id = assetId(asset);
  const file = "resource" in asset ? asset.resource.resourceData.additionalResources[0] : undefined;
  const link: JSX.AnchorHTMLAttributes<HTMLAnchorElement> =
    file === undefined
      ? { style: { cursor: "pointer" } }
      : { style: { cursor: "pointer", "text-decoration": "none" }, target: "_blank", href: getLink(file) };
  return (
    <a
      {...link}
      data-slot="results"
      onClick={() => {
        if (!("resourceId" in id)) state.playAsset.set(id);
      }}
    >
      {/* Legacy behavior: this bundle does not define the element of the ages, so the card has an empty box in their place
          (frontend/elements/src/_bundles/user/imports.ts, PB-Q-user-account-likes-ages). */}
      <AssetCard
        asset={asset}
        dense={false}
        emptyAges
        menu={
          <MenuKebab host={{ "data-slot": "menu" }}>
            <MenuLine icon="unlike" host={{ ref: onCapture("click", () => unlike(section, asset)) }} />
          </MenuKebab>
        }
      />
    </a>
  );
}
