// What a card does besides opening its asset (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs).
//
// Consumers: flippable-asset-card. Cases: flippable-asset-card.test.tsx.
import type { Asset, AssetId, AssetType, ResourceId, Route } from "../../../contract/index";
import { event as trackEvent } from "../../../lib/analytics";
import { api } from "../../../lib/api";
import { assetIdUuid } from "../../../lib/asset-id";
import { handleCrash, panic, unwrapOkJi } from "../../../lib/crash";
import type { Mutable } from "../../../lib/mutable";
import { assetDisplayName, assetId, assetType } from "../../../ui/asset-card/asset-fields";

const TODO_MESSAGE = "not yet implemented";

/** AssetType::display_name (shared/rust/src/domain/asset.rs:85-92). */
export const ASSET_TYPE_DISPLAY_NAME: Readonly<Record<AssetType, string>> = { jig: "JIG", resource: "resource", playlist: "playlist", course: "course" };

export function trackAction(action: "share" | "edit" | "play", asset: Asset): void {
  trackEvent(action, {
    "Asset ID": assetIdUuid(assetId(asset)),
    "Asset Type": ASSET_TYPE_DISPLAY_NAME[assetType(asset)],
    "Asset Name": assetDisplayName(asset),
  });
}

/**
 * Legacy behavior: a course crashes here and in every other place of the page
 * (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs:183, PB-Q-home-19).
 */
export function editRoute(id: AssetId): Route {
  if ("jigId" in id) return { Asset: { Edit: { Jig: [id.jigId, "Landing"] } } };
  if ("playlistId" in id) return { Asset: { Edit: { Playlist: [id.playlistId, "Landing"] } } };
  if ("resourceId" in id) return { Asset: { Edit: { Resource: [id.resourceId, "Landing"] } } };
  return panic(TODO_MESSAGE);
}

/**
 * on_like_click. Legacy behavior: the heart changes before the answer, and an error is a crash that leaves it so
 * (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs:300-306, PB-Q-home-15).
 */
export function toggleLike(id: AssetId, liked: Mutable<boolean>): void {
  const isLiked = liked.update((current) => !current);
  void sendLike(id, isLiked).then(undefined, handleCrash);
}

async function sendLike(id: AssetId, isLiked: boolean): Promise<void> {
  if ("jigId" in id) {
    const path = { jig_id: id.jigId };
    unwrapOkJi(await (isLiked ? api.withAuth("jig.Like", path) : api.withAuth("jig.Unlike", path)));
  } else if ("playlistId" in id) {
    const path = { playlist_id: id.playlistId };
    unwrapOkJi(await (isLiked ? api.withAuth("playlist.Like", path) : api.withAuth("playlist.Unlike", path)));
  } else if ("resourceId" in id) {
    const path = { resource_id: id.resourceId };
    unwrapOkJi(await (isLiked ? api.withAuth("resource.Like", path) : api.withAuth("resource.Unlike", path)));
  } else {
    panic(TODO_MESSAGE);
  }
}

/**
 * Counts a view of a resource. Legacy behavior: signed in too, it is counted as nobody's
 * (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs:247, PB-Q-home-39).
 */
export function countView(id: ResourceId): void {
  void api.noAuth("resource.View", { resource_id: id }).then(undefined, handleCrash);
}
