// The card that follows the pointer to the featured list
// (frontend/apps/crates/entry/admin/src/featured_assets/dom.rs:233-276).
// Consumers: featured-search.tsx. Cases: featured-assets.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Asset } from "../../../contract/index";
import type { Drag } from "../../../lib/drag";
import { onWindowCapture } from "../../../lib/listen";
import { AssetCard } from "../../../ui/asset-card/asset-card";
import { endDrag } from "./actions";
import type { FeaturedState } from "./state";

export interface DraggedAssetProps {
  /** Both read once: a new drag is a new card. */
  state: FeaturedState;
  drag: Drag<Asset>;
}

export function DraggedAsset(props: DraggedAssetProps): JSX.Element {
  const { state, drag } = props;
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) drag.update(event.clientX, event.clientY);
  });
  onWindowCapture("pointerup", (event) => {
    if (event.isPrimary) endDrag(state, drag, event.clientX, event.clientY);
  });
  onWindowCapture("pointercancel", (event) => {
    if (event.isPrimary) state.drag.set(null);
  });
  return (
    <div
      style={{
        position: "fixed",
        top: "0",
        left: "0",
        "z-index": "1",
        cursor: "grabbing",
        "touch-action": "none",
        "user-select": "none",
        "pointer-events": "none",
        transform: drag.transformSignal(),
      }}
    >
      <AssetCard asset={drag.data} bottomIndicator="Author" dense emptyAges />
    </div>
  );
}
