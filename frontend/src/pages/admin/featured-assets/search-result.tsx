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

/** The elements that a press in a card could have as its target; the rest was in the card's shadow root. */
const ANCHORS = '[data-component="AssetCard"], [data-component="MenuLine"], [data-slot="ages"], [data-slot="menu"], [data-slot="middle-indicator"], [data-slot="bottom-indicator"]';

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
    // Legacy behavior: the card, unless the press is on one of the parts that were slotted into it, which then comes
    // under the pointer in the card's place (featured_assets/dom.rs:298, PB-Q-admin-curation-62).
    const pressed = event.target instanceof Element ? event.target.closest(ANCHORS) : null;
    startDrag(state, asset, pressed ?? event.currentTarget, event.clientX, event.clientY);
  };
  // Legacy behavior: the line says "Play JIG" for a playlist too (featured_assets/dom.rs:334, PB-Q-admin-curation-52).
  const menu = (): JSX.Element => (
    <MenuKebab host={{ "data-slot": "menu" }}>
      <MenuLine icon="jig-play" host={{ ref: onCapture("click", () => state.playAsset.set(assetId(asset))) }} />
    </MenuKebab>
  );
  return (
    <div
      data-slot="results"
      style={{ cursor: "grab", "touch-action": "none", "user-select": "none", filter: isDragged() ? "grayscale(100%) opacity(0.5)" : "none" }}
      onPointerDown={onPointerDown}
    >
      {/* Legacy behavior: this bundle does not define the element of the ages, so the card has an empty box in their place
          (elements/src/_bundles/admin/imports.ts, PB-Q-admin-curation-64). */}
      <AssetCard asset={asset} bottomIndicator="Author" dense emptyAges menu={menu()} />
    </div>
  );
}
