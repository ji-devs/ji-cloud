// What the gallery does: loading by page, search, create, duplicate and delete
// (frontend/apps/crates/entry/asset/edit/src/gallery/actions/mod.rs and the menu handlers of its dom.rs).
// Every task goes through the one loader, so a new one replaces the one that runs.
// Cases: actions.test.ts, ../router.test.tsx.
import type { AssetId } from "../../../../contract/index";
import { event as analyticsEvent } from "../../../../lib/analytics";
import { createCourse, createJig, createPlaylist, createResource } from "../../../../lib/asset";
import { assetIdUuid } from "../../../../lib/asset-id";
import { refreshUser, withUser } from "../../../../lib/auth";
import { handleCrash } from "../../../../lib/crash";
import { canCreateJig, canCreatePlaylist, canCreateResource } from "../../../../lib/paywall";
import { assetId } from "../../../../ui/asset-card/asset-fields";
import { dialogLimit } from "../../../../ui/paywall-dialog/paywall-dialog";
import { error } from "../../../../ui/toasts/toasts";
import { browse, browseAiCreations, copy, remove, search, searchAiCreations, type AssetPage } from "./requests";
import type { GalleryState } from "./state";

const STR_LOAD_FAILED = "We couldn’t load your content. Please check your connection and try again.";
const STR_DELETE_FAILED = "That couldn’t be deleted. Please check your connection and try again.";
const STR_COURSE_LIMIT = "Looking to create a course? Upgrade now for UNLIMITED access to Jigzi Studio.";
const STR_JIG_LIMIT = `
                        Wanting to create more JIGs?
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
  switch (state.visibleAssets.get()) {
    case "Published":
      return true;
    case "Draft":
      return false;
    case "All":
    case "AiCreations":
      return undefined;
  }
}

/** A page of the search, or without words of all assets. The first page takes the place of what is shown. */
function loadPage(state: GalleryState, page: number): void {
  state.loader.load(async (step, client) => {
    const query = state.query.get();
    const isPublished = isPublishedFilter(state);
    const find = (): Promise<AssetPage | undefined> => {
      if (state.visibleAssets.get() === "AiCreations") return query === "" ? browseAiCreations(step, client, page) : searchAiCreations(step, client, query);
      if (query === "") return browse(step, client, state.assetType, page, isPublished);
      // The search knows only what is published.
      if (isPublished === false) return Promise.resolve({ assets: [], total: 0 });
      return search(step, client, state.assetType, query, page);
    };
    const found = await find();
    if (found === undefined) {
      error(STR_LOAD_FAILED);
      return;
    }
    state.totalAssetCount.set(found.total);
    state.nextPage.set(page + 1);
    // Copies, so that <For> builds every card again: a shown card whose thumbnail is missing asks the screenshot service
    // for it again.
    state.assets.update((assets) => (page === 0 ? found.assets : [...assets.map((asset) => ({ ...asset })), ...found.assets]));
  });
}

/** The first page, also after another choice in the filter. */
export function loadFirstPage(state: GalleryState): void {
  loadPage(state, 0);
}

/** The search field's event; an empty field shows all assets again. */
export function searchChanged(state: GalleryState, query: string): void {
  state.query.set(query);
  loadPage(state, 0);
}

/** "See more". */
export function loadMore(state: GalleryState): void {
  loadPage(state, state.nextPage.get());
}

async function canCreate(state: GalleryState): Promise<boolean> {
  switch (state.assetType) {
    case "jig":
      return allowed(await canCreateJig(withUser((user) => user.total_jig_count) ?? 0), STR_JIG_LIMIT);
    case "resource":
      return allowed(await canCreateResource(withUser((user) => user.resource_count) ?? 0), STR_RESOURCE_LIMIT);
    case "playlist":
      return allowed(canCreatePlaylist(), STR_PLAYLIST_LIMIT);
    case "course":
      return allowed(await canCreateJig(withUser((user) => user.course_count) ?? 0), STR_COURSE_LIMIT);
  }
}

function allowed(can: boolean, message: string): boolean {
  if (!can) dialogLimit(message);
  return can;
}

/** The "New" box. The create functions check a limit of their own after this one (lib/asset.ts). */
export function createClicked(state: GalleryState): void {
  void create(state).then(undefined, handleCrash);
}

async function create(state: GalleryState): Promise<void> {
  if (!(await canCreate(state))) return;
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

/** The menu's "Duplicate": a copy counts like a new one. */
export function duplicateClicked(state: GalleryState, id: AssetId): void {
  state.loader.load(async (step, client) => {
    if (!(await step(canCreate(state)))) return;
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
    if (!deleted) {
      error(STR_DELETE_FAILED);
      return;
    }
    state.assets.update((assets) => assets.filter((asset) => assetIdUuid(assetId(asset)) !== assetIdUuid(id)));
  });
}
