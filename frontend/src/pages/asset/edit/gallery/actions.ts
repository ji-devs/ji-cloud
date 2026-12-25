// What the gallery does: loading by page, search, create, duplicate and delete
// (frontend/apps/crates/entry/asset/edit/src/gallery/actions/mod.rs and the menu handlers of its dom.rs).
// Every task goes through the one loader, so a new one replaces the one that runs.
// Cases: actions.test.ts, ../router.test.tsx.
import type { AssetId, Client } from "../../../../contract/index";
import { event as analyticsEvent } from "../../../../lib/analytics";
import { createCourse, createJig, createPlaylist, createResource } from "../../../../lib/asset";
import { assetIdUuid } from "../../../../lib/asset-id";
import type { Run } from "../../../../lib/async-loader";
import { refreshUser, withUser } from "../../../../lib/auth";
import { panic, unwrapJi } from "../../../../lib/crash";
import { canCreateJig, canCreatePlaylist, canCreateResource } from "../../../../lib/paywall";
import { assetId } from "../../../../ui/asset-card/asset-fields";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { browse, copy, remove, search } from "./requests";
import type { GalleryState } from "./state";

const STR_JIG_LIMIT = `
                        Wanting to create more than 3 JIGs?
                        Upgrade to Pro to create UNLIMITED JIGs.
                    `;
const STR_RESOURCE_LIMIT = `
                        Wanting to create more resources?
                        Upgrade now to create UNLIMITED resources.
                    `;
const STR_PLAYLIST_LIMIT = `
                        Wanting to create a playlist?
                        Upgrade now to create UNLIMITED playlists.
                    `;

function isPublishedFilter(state: GalleryState): boolean | undefined {
  const visible = state.visibleAssets.get();
  return visible === "All" ? undefined : visible === "Published";
}

/** The next page of assets and, each time, the metadata, whose answer nothing in the gallery shows. */
export function loadData(state: GalleryState): void {
  state.loader.load(async (step, client) => {
    await Promise.all([loadAssets(state, step, client), step(client.withAuth("meta.Get", {}))]);
  });
}

async function loadAssets(state: GalleryState, step: Run, client: Client): Promise<void> {
  const page = await browse(step, client, state.assetType, state.nextPage.get(), isPublishedFilter(state));
  // Legacy behavior: a failed page crashes the gallery (gallery/actions/mod.rs:59-61, PB-Q-asset-edit-46).
  if (page === undefined) panic("not yet implemented");
  state.totalAssetCount.set(page.total);
  state.nextPage.update((next) => next + 1);
  // Copies, so that <For> builds every card again, as replace_cloned did (gallery/actions/mod.rs:58-65): a shown card
  // whose thumbnail is missing asks the screenshot service for it again.
  state.assets.update((assets) => [...assets.map((asset) => ({ ...asset })), ...page.assets]);
}

/** The next page without the metadata: an emptied search field, and the hidden filter. */
export function loadAssetsRegular(state: GalleryState): void {
  state.loader.load((step, client) => loadAssets(state, step, client));
}

/**
 * The search field's event.
 * Legacy behavior: a search leaves the page number alone, and emptying the field appends the next page to the search's
 * results (gallery/actions/mod.rs:84-110, dom.rs:153-160, PB-Q-asset-edit-25).
 */
export function searchChanged(state: GalleryState, query: string): void {
  if (query === "") {
    loadAssetsRegular(state);
    return;
  }
  state.loader.load(async (step, client) => {
    state.assets.set(unwrapJi(await search(step, client, state.assetType, query, isPublishedFilter(state))));
  });
}

/** "See more". Legacy behavior: it asks for the metadata again (dom.rs:304-308, PB-Q-asset-edit-26). */
export function loadMore(state: GalleryState): void {
  state.loader.load(async () => {
    loadData(state);
  });
}

function canCreate(state: GalleryState): boolean {
  switch (state.assetType) {
    case "jig":
      return allowed(canCreateJig(withUser((user) => user.total_jig_count) ?? 0), STR_JIG_LIMIT);
    case "resource":
      return allowed(canCreateResource(withUser((user) => user.resource_count) ?? 0), STR_RESOURCE_LIMIT);
    case "playlist":
      return allowed(canCreatePlaylist(), STR_PLAYLIST_LIMIT);
    case "course":
      // Legacy behavior: "New Course" crashes the page (gallery/actions/mod.rs:144, PB-Q-asset-edit-27).
      return panic("internal error: entered unreachable code");
  }
}

function allowed(can: boolean, message: string): boolean {
  if (!can) dialogLimit(message);
  return can;
}

/** The "New" box. The create functions check a limit of their own after this one (lib/asset.ts). */
export function createClicked(state: GalleryState): void {
  if (!canCreate(state)) return;
  switch (state.assetType) {
    case "jig":
      createJig(dialogLimit);
      break;
    case "resource":
      createResource(dialogLimit);
      break;
    case "playlist":
      createPlaylist(dialogLimit);
      break;
    case "course":
      createCourse(dialogLimit);
      break;
  }
  analyticsEvent("Asset Gallery Create");
}

/**
 * The menu's "Duplicate".
 * Legacy behavior: every type is held to the JIG limit, a type other than JIG by the count of published JIGs
 * (dom.rs:240-256, PB-Q-asset-edit-28).
 */
export function duplicateClicked(state: GalleryState, id: AssetId): void {
  const jigCount = withUser((user) => ("jigId" in id ? user.total_jig_count : user.jig_count)) ?? 0;
  if (!allowed(canCreateJig(jigCount), STR_JIG_LIMIT)) return;
  state.loader.load(async (step, client) => {
    const asset = await copy(step, client, id);
    if (asset !== undefined) state.assets.update((assets) => [asset, ...assets]);
    await step(refreshUser({ client }));
  });
}

/** The delete question's "Yes, delete". */
export function deleteAsset(state: GalleryState, id: AssetId): void {
  state.loader.load(async (step, client) => {
    const deleted = await remove(step, client, id);
    await step(refreshUser({ client }));
    // Legacy behavior: a failed delete crashes the gallery (gallery/actions/mod.rs:201-203, PB-Q-asset-edit-46).
    if (!deleted) panic("not yet implemented");
    state.assets.update((assets) => assets.filter((asset) => assetIdUuid(assetId(asset)) !== assetIdUuid(id)));
  });
}
