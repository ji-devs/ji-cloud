// An asset card that does something when it is clicked: the dense card with its author, as the landing, courses and
// member pages show it (landing/dom.rs:162-176, courses_list/dom.rs:51-64, member_details/dom.rs:409-441).
//
// Cases: cards.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Asset } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { AssetCard } from "../../../ui/asset-card/asset-card";

export interface AssetTileProps {
  asset: Asset;
  /** A click anywhere on the card, also on the author's link. */
  onClick: () => void;
}

export function AssetTile(props: AssetTileProps): JSX.Element {
  return (
    <div data-component="AssetTile" style={{ cursor: "pointer" }} ref={onCapture("click", () => props.onClick())}>
      {/* Legacy behavior: this bundle does not define the element of the ages, so the card has an empty box in their place
          (elements/src/_bundles/community/imports.ts:1-27, PB-Q-community-56). */}
      <AssetCard asset={props.asset} bottomIndicator="Author" dense emptyAges />
    </div>
  );
}
