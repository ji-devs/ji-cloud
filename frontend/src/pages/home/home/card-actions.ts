// What a card does besides opening its asset (frontend/apps/crates/entry/home/src/home/dom/flippable_asset_card.rs).
//
// Consumers: flippable-asset-card. Cases: flippable-asset-card.test.tsx.
import type { Asset, AssetId, AssetType, EmptyError, FetchError, ResourceId, Result, Route } from "../../../contract/index";
import { event as trackEvent } from "../../../lib/analytics";
import { api } from "../../../lib/api";
import { assetIdUuid } from "../../../lib/asset-id";
import { handleCrash, panic } from "../../../lib/crash";
import type { Mutable } from "../../../lib/mutable";
import { toastOnErr } from "../../../ui/toasts/toasts";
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

/** The heart changes at once, and back when the server refuses. A signed-out visitor is only led to the login. */
export function toggleLike(id: AssetId, liked: Mutable<boolean>, isSignedIn: boolean): void {
  const isLiked = !liked.get();
  if (isSignedIn) liked.set(isLiked);
  const send = async (): Promise<void> => {
    if (!toastOnErr(await sendLike(id, isLiked)).ok && isSignedIn) liked.set(!isLiked);
  };
  void send().then(undefined, handleCrash);
}

function sendLike(id: AssetId, isLiked: boolean): Promise<Result<null, FetchError<EmptyError>>> {
  if ("jigId" in id) return api.withAuth(isLiked ? "jig.Like" : "jig.Unlike", { jig_id: id.jigId });
  if ("playlistId" in id) return api.withAuth(isLiked ? "playlist.Like" : "playlist.Unlike", { playlist_id: id.playlistId });
  if ("resourceId" in id) return api.withAuth(isLiked ? "resource.Like" : "resource.Unlike", { resource_id: id.resourceId });
  return panic(TODO_MESSAGE);
}

/** Counts a view of a resource; the server keeps no account of who it was. */
export function countView(id: ResourceId): void {
  void api.noAuth("resource.View", { resource_id: id }).then(undefined, handleCrash);
}
