// The names of the asset types in the gallery (frontend/apps/crates/entry/asset/edit/src/gallery/state.rs).
import type { AssetType } from "../../../../contract/index";

const STR_ASSET_TYPE_NAME: Readonly<Record<AssetType, string>> = {
  jig: "JIG",
  resource: "Resource",
  playlist: "Playlist",
  course: "Course",
};

/** Gallery::asset_type_name. */
export function assetTypeName(assetType: AssetType): string {
  return STR_ASSET_TYPE_NAME[assetType];
}
