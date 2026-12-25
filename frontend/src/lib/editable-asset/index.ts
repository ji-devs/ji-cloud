// The asset being edited, of any type (frontend/apps/crates/utils/src/editable_asset/mod.rs).
//
// Owns: the EditableAsset union, its conversions and the fields only some types have. Fields that every type has
// (cover, displayName, description, language, categories, additionalResources, privacyLevel, publishedAt, id,
// deepClone, saveDraft, publish) are read directly; `kind` is the asset type.
// Consumers: the asset editors, the publish pages, admin curation. Cases: editable-asset.test.ts.
import type { AffiliationId, AgeRangeId, Asset, AssetId } from "../../contract/index";
import { panic } from "../crash";
import type { Mutable } from "../mutable";
import { EditableCourse } from "./editable-course";
import { EditableJig } from "./editable-jig";
import { EditablePlaylist } from "./editable-playlist";
import { EditableResource } from "./editable-resource";

export { EditableCourse, EditableJig, EditablePlaylist, EditableResource };

export type EditableAsset = EditableJig | EditablePlaylist | EditableResource | EditableCourse;

/** From<AssetId>. */
export function editableAssetFromId(id: AssetId): EditableAsset {
  if ("jigId" in id) return EditableJig.fromId(id.jigId);
  if ("playlistId" in id) return EditablePlaylist.fromId(id.playlistId);
  if ("resourceId" in id) return EditableResource.fromId(id.resourceId);
  return EditableCourse.fromId(id.courseId);
}

/** EditableAsset::id. */
export function editableAssetId(asset: EditableAsset): AssetId {
  switch (asset.kind) {
    case "jig":
      return { jigId: asset.id };
    case "playlist":
      return { playlistId: asset.id };
    case "resource":
      return { resourceId: asset.id };
    case "course":
      return { courseId: asset.id };
  }
}

/** EditableAsset::age_ranges. */
// Legacy behavior: a course has none, and asking crashes the page
// (frontend/apps/crates/utils/src/editable_asset/mod.rs:71, PB-Q-asset-edit-01).
export function editableAssetAgeRanges(asset: EditableAsset): Mutable<Set<AgeRangeId>> {
  return asset.kind === "course" ? panic("not implemented: unsupported age_range kind!") : asset.ageRanges;
}

/** EditableAsset::affiliations. */
// Legacy behavior: a course has none, and asking crashes the page
// (frontend/apps/crates/utils/src/editable_asset/mod.rs:98, PB-Q-asset-edit-01).
export function editableAssetAffiliations(asset: EditableAsset): Mutable<Set<AffiliationId>> {
  return asset.kind === "course" ? panic("not implemented: unsupported affiliation kind!") : asset.affiliations;
}

function assetKind(asset: Asset): EditableAsset["kind"] {
  if ("jig" in asset) return "jig";
  if ("playlist" in asset) return "playlist";
  return "resource" in asset ? "resource" : "course";
}

/** AssetType's Debug name, in the assert's message. */
const DEBUG_NAME = { jig: "Jig", playlist: "Playlist", resource: "Resource", course: "Course" } as const;

/** fill_from_asset: another type than the record's is a crash (assert_eq!). */
export function fillFromAsset(target: EditableAsset, asset: Asset): void {
  if (target.kind === "jig" && "jig" in asset) return target.fill(asset.jig);
  if (target.kind === "playlist" && "playlist" in asset) return target.fill(asset.playlist);
  if (target.kind === "resource" && "resource" in asset) return target.fill(asset.resource);
  if (target.kind === "course" && "course" in asset) return target.fill(asset.course);
  panic(
    `assertion \`left == right\` failed\n  left: ${DEBUG_NAME[target.kind]}\n right: ${DEBUG_NAME[assetKind(asset)]}`,
  );
}

/** EditableAsset::as_jig. */
export function asJig(asset: EditableAsset): EditableJig {
  return asset.kind === "jig" ? asset : panic("internal error: entered unreachable code");
}
