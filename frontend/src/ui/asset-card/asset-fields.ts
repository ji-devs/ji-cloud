// Reading an Asset whatever its type: the accessors of `impl Asset` (shared/rust/src/domain/asset.rs) the card and the
// galleries use. Consumers: ui/asset-card and the pages that list assets. Cases: asset-card.test.tsx.
import type { AdditionalResource, AgeRangeId, Asset, AssetId, AssetType, LiteModule, PrivacyLevel, UserId } from "../../contract/index";
import { panic } from "../../lib/crash";

export function assetId(asset: Asset): AssetId {
  if ("jig" in asset) return { jigId: asset.jig.id };
  if ("playlist" in asset) return { playlistId: asset.playlist.id };
  if ("resource" in asset) return { resourceId: asset.resource.id };
  return { courseId: asset.course.id };
}

export function assetType(asset: Asset): AssetType {
  if ("jig" in asset) return "jig";
  if ("playlist" in asset) return "playlist";
  if ("resource" in asset) return "resource";
  return "course";
}

/** What the four responses have under the same name. */
function common(asset: Asset) {
  if ("jig" in asset) return asset.jig;
  if ("playlist" in asset) return asset.playlist;
  if ("resource" in asset) return asset.resource;
  return asset.course;
}

/** What the four data records have under the same name. */
function commonData(asset: Asset) {
  if ("jig" in asset) return asset.jig.jigData;
  if ("playlist" in asset) return asset.playlist.playlistData;
  if ("resource" in asset) return asset.resource.resourceData;
  return asset.course.courseData;
}

export function assetDisplayName(asset: Asset): string {
  return commonData(asset).displayName;
}

export function assetLanguage(asset: Asset): string {
  return commonData(asset).language;
}

export function assetPrivacyLevel(asset: Asset): PrivacyLevel {
  return commonData(asset).privacyLevel;
}

export function assetLikes(asset: Asset): number {
  return common(asset).likes;
}

/** A resource counts views. */
export function assetPlays(asset: Asset): number {
  if ("jig" in asset) return asset.jig.plays;
  if ("playlist" in asset) return asset.playlist.plays;
  if ("resource" in asset) return asset.resource.views;
  return asset.course.plays;
}

export function assetPremium(asset: Asset): boolean {
  return common(asset).adminData.premium;
}

export function assetLiveUpToDate(asset: Asset): boolean {
  return common(asset).liveUpToDate;
}

export function assetAuthorId(asset: Asset): UserId | null {
  return common(asset).authorId;
}

export function assetAuthorName(asset: Asset): string | null {
  return common(asset).authorName;
}

/** A JIG's cover is its first module. */
export function assetCover(asset: Asset): LiteModule | null {
  if ("jig" in asset) return asset.jig.jigData.modules[0] ?? null;
  if ("playlist" in asset) return asset.playlist.playlistData.cover;
  if ("resource" in asset) return asset.resource.resourceData.cover;
  return asset.course.courseData.cover;
}

/** Asset::age_ranges: a course has none and crashes (asset.rs `unimplemented!()`). */
export function assetAgeRanges(asset: Asset): readonly AgeRangeId[] {
  if ("jig" in asset) return asset.jig.jigData.ageRanges;
  if ("playlist" in asset) return asset.playlist.playlistData.ageRanges;
  if ("resource" in asset) return asset.resource.resourceData.ageRanges;
  return panic("not implemented");
}

/** The first file or link of a resource: what "View" opens and what its type label names. */
export function firstResource(asset: Asset): AdditionalResource | undefined {
  return "resource" in asset ? asset.resource.resourceData.additionalResources[0] : undefined;
}
