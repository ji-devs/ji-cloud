// The picture in the window of a filled sidebar spot: the screenshot of a module, of a playlist's or course's cover, or
// of the first module of a playlist's JIG (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/spot/dom.rs:166-218).
// Consumer: sidebar-spot.tsx, once per route. Cases: sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import type { AssetId } from "../../../../../../contract/index";
import { ModuleThumbnail, type ModuleThumbnailProps } from "../../../../../../ui/module-thumbnail/module-thumbnail";
import type { SpotItem } from "../../state";

export type ThumbnailItem = Exclude<SpotItem, { readonly unit: unknown }>;

export interface SpotThumbnailProps {
  /** Both read once. `assetId` is the edited asset's. */
  readonly assetId: AssetId;
  readonly item: ThumbnailItem;
}

function picture({ assetId, item }: SpotThumbnailProps): Pick<ModuleThumbnailProps, "assetId" | "module" | "draftOrLive"> {
  if ("module" in item) return { assetId, module: item.module, draftOrLive: "draft" };
  if ("cover" in item) return { assetId, module: item.cover, draftOrLive: "draft" };
  // Often another teacher's: only what they published.
  return { assetId: { jigId: item.jig.id }, module: item.jig.jigData.modules[0], draftOrLive: "live" };
}

export function SpotThumbnail(props: SpotThumbnailProps): JSX.Element {
  return <ModuleThumbnail {...picture(props)} fallback="Module" live host={{ "data-slot": "thumbnail" }} />;
}
