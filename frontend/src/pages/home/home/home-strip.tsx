// A strip of assets on the page of a signed-in visitor, such as "My likes"
// (frontend/apps/crates/entry/home/src/home/dom/mod.rs, render_strip).
//
// Consumers: home. Cases: home.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Asset, AssetId } from "../../../contract/index";
import { getUserId } from "../../../lib/auth";
import { emitted, routedMemo } from "../../../lib/routed";
import { assetId } from "../../../ui/asset-card/asset-fields";
import { HomeSearchResultsSection } from "../../../ui/home-search-results-section/home-search-results-section";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import { FlippableAssetCard } from "./flippable-asset-card";

export interface HomeStripProps {
  heading: string;
  /** A file of entry/home/jigs, without its extension. */
  icon: string;
  /** null until loaded. Nothing shows when there is none. */
  assets: readonly Asset[] | null;
  onPlay: (id: AssetId) => void;
}

export function HomeStrip(props: HomeStripProps): JSX.Element {
  const userId = getUserId();
  const assets = routedMemo(() => props.assets);
  return (
    // Legacy behavior: every strip is of the kind "jig", also that of the playlists
    // (frontend/apps/crates/entry/home/src/home/dom/mod.rs:107-109, PB-Q-home-43).
    <HomeSearchResultsSection
      strip
      mobileRow
      heading={
        <h3
          data-slot="heading"
          style={{
            color: "var(--dark-blue-4)",
            "font-weight": "600",
            "font-size": "24px",
            margin: "0",
            padding: "24px",
            "padding-bottom": "0",
            display: "flex",
            gap: "10px",
            "align-items": "end",
            // Over the row, whose padding leaves room for the characters that jump out from behind the cards.
            position: "absolute",
          }}
        >
          <ImgUi path={`entry/home/jigs/${props.icon}.svg`} host={{ style: { height: "52px" } }} />
          {props.heading}
        </h3>
      }
      host={{ style: { display: emitted(assets)?.length === 0 ? "none" : undefined } }}
    >
      <Show when={emitted(assets)} fallback={<progress data-slot="results" />}>
        {(loaded) => <For each={loaded()}>{(asset) => <FlippableAssetCard asset={asset} userId={userId} onPlay={() => props.onPlay(assetId(asset))} />}</For>}
      </Show>
    </HomeSearchResultsSection>
  );
}
