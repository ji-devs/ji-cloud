// Reading an AssetId (shared/rust/src/domain/asset.rs), in its wire form and in the form routes carry.
//
// Owns: the id inside, the asset type, and the conversion between the two spellings. Consumers: every page and
// module that knows its asset. Cases: asset-id.test.ts.
import type { AssetId, AssetType, RouteAssetId } from "../contract/index";

/** AssetId::uuid. */
export function assetIdUuid(id: AssetId): string {
  if ("jigId" in id) return id.jigId;
  if ("playlistId" in id) return id.playlistId;
  if ("resourceId" in id) return id.resourceId;
  return id.courseId;
}

/** From<&AssetId> for AssetType; the value is also AssetType::as_str. */
export function assetIdType(id: AssetId): AssetType {
  if ("jigId" in id) return "jig";
  if ("playlistId" in id) return "playlist";
  if ("resourceId" in id) return "resource";
  return "course";
}

export function routeAssetIdToAssetId(id: RouteAssetId): AssetId {
  if ("JigId" in id) return { jigId: id.JigId };
  if ("PlaylistId" in id) return { playlistId: id.PlaylistId };
  if ("ResourceId" in id) return { resourceId: id.ResourceId };
  return { courseId: id.CourseId };
}

export function assetIdToRouteAssetId(id: AssetId): RouteAssetId {
  if ("jigId" in id) return { JigId: id.jigId };
  if ("playlistId" in id) return { PlaylistId: id.playlistId };
  if ("resourceId" in id) return { ResourceId: id.resourceId };
  return { CourseId: id.courseId };
}
