// The picture in the window of a filled sidebar spot: the screenshot of a module, of a playlist's or course's cover, or
// of the first module of a playlist's JIG (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/dom.rs:166-218).
// Consumer: sidebar-spot.tsx, once per route. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AssetId, LiteModule } from "../../../../../../contract/index";
import { ModuleThumbnail } from "../../../../../../ui/module-thumbnail/module-thumbnail";
import type { SpotItem } from "../../state";

export type ThumbnailItem = Exclude<SpotItem, { readonly unit: unknown }>;

export interface SpotThumbnailProps {
  /** Both read once. `assetId` is the edited asset's. */
  readonly assetId: AssetId;
  readonly item: ThumbnailItem;
}

function picture({ assetId, item }: SpotThumbnailProps): { readonly assetId: AssetId; readonly module: LiteModule | undefined } {
  if ("module" in item) return { assetId, module: item.module };
  if ("cover" in item) return { assetId, module: item.cover };
  return { assetId: { jigId: item.jig.id }, module: item.jig.jigData.modules[0] };
}

export function SpotThumbnail(props: SpotThumbnailProps): JSX.Element {
  const { assetId, module } = picture(props);
  // Legacy behavior: a missing picture of a playlist's JIG, which is another teacher's live one, is asked for as a draft
  // (entry/asset/edit/src/edit/sidebar/spot/dom.rs:209-216, PB-Q-asset-edit-24).
  return <ModuleThumbnail assetId={assetId} module={module} fallback="Module" draftOrLive="draft" live host={{ "data-slot": "thumbnail" }} />;
}
