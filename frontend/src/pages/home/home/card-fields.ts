// What the back of a card shows of its asset, whatever the type: the accessors of `impl Asset`
// (shared/rust/src/domain/asset.rs) that ui/asset-card does not need. Consumers: flippable-asset-card.
// Cases: flippable-asset-card.test.tsx.
import type { AdditionalResource, Asset, CategoryId } from "../../../contract/index";
import { panic } from "../../../lib/crash";

function response(asset: Asset) {
  if ("jig" in asset) return asset.jig;
  if ("playlist" in asset) return asset.playlist;
  if ("resource" in asset) return asset.resource;
  return asset.course;
}

function data(asset: Asset) {
  if ("jig" in asset) return asset.jig.jigData;
  if ("playlist" in asset) return asset.playlist.playlistData;
  if ("resource" in asset) return asset.resource.resourceData;
  return asset.course.courseData;
}

export function assetPublishedAt(asset: Asset): string | null {
  return response(asset).publishedAt;
}

export function assetDescription(asset: Asset): string {
  return data(asset).description;
}

export function assetCategories(asset: Asset): readonly CategoryId[] {
  return data(asset).categories;
}

export function assetAdditionalResources(asset: Asset): readonly AdditionalResource[] {
  return data(asset).additionalResources;
}

/** Asset::is_liked: a course has none and crashes (asset.rs `todo!()`). */
export function assetIsLiked(asset: Asset): boolean {
  if ("jig" in asset) return asset.jig.isLiked;
  if ("playlist" in asset) return asset.playlist.isLiked;
  if ("resource" in asset) return asset.resource.isLiked;
  return panic("not yet implemented");
}
