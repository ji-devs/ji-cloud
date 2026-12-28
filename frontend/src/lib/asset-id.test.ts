import { expect, it } from "vitest";
import type { AssetId, AssetType, RouteAssetId } from "../contract/index";
import { assetIdToRouteAssetId, assetIdType, assetIdUuid, routeAssetIdToAssetId } from "./asset-id";

it.each<[AssetId, RouteAssetId, AssetType]>([
  [{ jigId: "1" }, { JigId: "1" }, "jig"],
  [{ playlistId: "1" }, { PlaylistId: "1" }, "playlist"],
  [{ resourceId: "1" }, { ResourceId: "1" }, "resource"],
  [{ courseId: "1" }, { CourseId: "1" }, "course"],
])("%j", (id, route, type) => {
  expect(assetIdUuid(id)).toBe("1");
  expect(assetIdType(id)).toBe(type);
  expect(assetIdToRouteAssetId(id)).toEqual(route);
  expect(routeAssetIdToAssetId(route)).toEqual(id);
});
