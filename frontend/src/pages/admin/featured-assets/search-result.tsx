// A found asset, to drag into the featured list or to play from its menu
// (frontend/apps/crates/entry/admin/src/featured_assets/dom.rs:293-345).
// Consumers: featured-search.tsx. Cases: featured-assets.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Asset } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { assetId } from "../../../ui/asset-card/asset-fields";
import { MenuKebab } from "../../../ui/menu-kebab/menu-kebab";
import { MenuLine } from "../../../ui/menu-line/menu-line";
import { featuredId, startDrag } from "./actions";
import type { FeaturedState } from "./state";

const STR_PLAY_PLAYLIST = "Play playlist";

export interface SearchResultProps {
  /** Both read once. */
  state: FeaturedState;
  asset: Asset;
}

export function SearchResult(props: SearchResultProps): JSX.Element {
  const { state, asset } = props;
  const isDragged = (): boolean => {
    const drag = state.drag.signal();
    return drag !== null && featuredId(drag.data) === featuredId(asset);
  };
  const onPointerDown = (event: PointerEvent & { readonly currentTarget: HTMLElement }): void => {
    if (!event.isPrimary) return;
    startDrag(state, asset, event.currentTarget.querySelector('[data-component="AssetCard"]') ?? event.currentTarget, event.clientX, event.clientY);
  };
  const menu = (): JSX.Element => (
    <MenuKebab host={{ "data-slot": "menu" }}>
      <MenuLine icon="jig-play" customLabel={state.kind === "Playlists" ? STR_PLAY_PLAYLIST : undefined} host={{ ref: onCapture("click", () => state.playAsset.set(assetId(asset))) }} />
    </MenuKebab>
  );
  return (
    <div
      data-slot="results"
      style={{ cursor: "grab", "touch-action": "none", "user-select": "none", filter: isDragged() ? "grayscale(100%) opacity(0.5)" : "none" }}
      onPointerDown={onPointerDown}
    >
      <AssetCard asset={asset} bottomIndicator="Author" dense menu={menu()} />
    </div>
  );
}
