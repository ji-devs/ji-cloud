// Searching assets and changing the featured list (frontend/apps/crates/entry/admin/src/featured_assets/actions.rs and
// the drop handler of dom.rs).
//
// Consumers: featured-assets.tsx and its parts. Cases: featured-assets.test.tsx.
import type { Asset, Client } from "../../../contract/index";
import { assetIdUuid } from "../../../lib/asset-id";
import { createAsyncLoader, type LoaderTask, type Run } from "../../../lib/async-loader";
import { rethrowIfCrash } from "../../../lib/crash";
import { Drag } from "../../../lib/drag";
import { assetId } from "../../../ui/asset-card/asset-fields";
import { jigSearchQuery } from "../../../ui/asset-search-bar/search-selected";
import { error, toastOnErr } from "../../../ui/toasts/toasts";
import { STR_KIND, type FeaturedState } from "./state";

const STR_NOT_SAVED = "The list couldn’t be saved. Please try again.";
const STR_NOT_LOADED = "Wait until the list is loaded";

/** spawn_local: a task that nothing replaces or cancels. */
function spawn(task: LoaderTask): void {
  createAsyncLoader().load(task);
}

export function featuredId(asset: Asset): string {
  return assetIdUuid(assetId(asset));
}

interface Found {
  readonly assets: readonly Asset[];
  readonly total: number;
}

/** Without the account: everybody sees the list, so only what everybody can find belongs in it. */
async function find(state: FeaturedState, run: Run, client: Client): Promise<Found | null> {
  const query = { ...state.searched.query, page: state.nextPage.get() };
  if (state.kind === "Jigs") {
    const answer = toastOnErr(await run(client.noAuth("jig.Search", {}, query)));
    return answer.ok ? { assets: answer.value.jigs.map((jig) => ({ jig })), total: answer.value.totalJigCount } : null;
  }
  const answer = toastOnErr(await run(client.noAuth("playlist.Search", {}, query)));
  return answer.ok ? { assets: answer.value.playlists.map((playlist) => ({ playlist })), total: answer.value.totalPlaylistCount } : null;
}

/** The next page of what was searched for, added to the results. */
export function searchMore(state: FeaturedState): void {
  state.loader.load(async (run, client) => {
    const found = await find(state, run, client);
    if (found === null) return;
    state.searchResults.update((results) => [...results, ...found.assets]);
    state.totalCount.set(found.total);
    state.nextPage.update((page) => page + 1);
  });
}

/** What the bar says now, from the first page. */
export function searchAnew(state: FeaturedState): void {
  state.searched.query = jigSearchQuery(state.selected, 0);
  state.activeQuery.set(state.selected.query.get());
  state.nextPage.set(0);
  state.searchResults.set([]);
  searchMore(state);
}

/** Until the list is there nothing can be added to it: what is saved replaces the whole list. */
export function loadFeatured(state: FeaturedState): void {
  state.hasListFailed.set(false);
  spawn(async (run, client) => {
    const assets = await loadList(state, run, client);
    state.hasListFailed.set(assets === null);
    if (assets === null) return;
    state.saves.saved = assets;
    state.featuredAssets.set(assets);
    state.isListLoaded.set(true);
  });
}

async function loadList(state: FeaturedState, run: Run, client: Client): Promise<readonly Asset[] | null> {
  if (state.kind === "Jigs") {
    const answer = await run(client.withAuth("jig.Featured", {}));
    return answer.ok ? answer.value.jigs.map((jig) => ({ jig })) : null;
  }
  const answer = await run(client.withAuth("playlist.Featured", {}));
  return answer.ok ? answer.value.playlists.map((playlist) => ({ playlist })) : null;
}

/** Saves the list as it is now. One save at a time: what changes meanwhile is saved after it. */
function updateFeatured(state: FeaturedState): void {
  const { saves } = state;
  saves.isBehind = true;
  if (saves.isRunning) return;
  saves.isRunning = true;
  spawn(async (run, client) => {
    try {
      while (saves.isBehind) {
        saves.isBehind = false;
        const assets = state.featuredAssets.get();
        const ids = assets.map(featuredId);
        const answer = await run(state.kind === "Jigs" ? client.withAuth("jig.FeaturedUpdate", {}, { jigs: ids }) : client.withAuth("playlist.FeaturedUpdate", {}, { playlists: ids }));
        if (answer.ok) saves.saved = assets;
        else if (!saves.isBehind) {
          state.featuredAssets.set(saves.saved);
          error(STR_NOT_SAVED);
        }
      }
    } finally {
      saves.isRunning = false;
    }
  });
}

export function moveFeatured(state: FeaturedState, from: number, to: number): void {
  const assets = [...state.featuredAssets.get()];
  if (from === to || from >= assets.length || to >= assets.length) return;
  assets.splice(to, 0, ...assets.splice(from, 1));
  state.featuredAssets.set(assets);
  updateFeatured(state);
}

export function removeFeatured(state: FeaturedState, at: number): void {
  state.featuredAssets.update((assets) => assets.filter((_, index) => index !== at));
  updateFeatured(state);
}

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;

/** Whether it is an asset of the kind of this list: its key, and an object with an id under it. The other fields are not looked at. */
function isOfKind(state: FeaturedState, asset: unknown): asset is Asset {
  if (!isObject(asset)) return false;
  const inner = state.kind === "Jigs" ? "jig" in asset && asset.jig : "playlist" in asset && asset.playlist;
  return isObject(inner) && "id" in inner && typeof inner.id === "string";
}

function parseAsset(state: FeaturedState, data: string): Asset | undefined {
  try {
    const asset: unknown = JSON.parse(data);
    return isOfKind(state, asset) ? asset : undefined;
  } catch (thrown) {
    rethrowIfCrash(thrown);
    return undefined;
  }
}

/** custom-drop on the list: `data` is the dropped asset as JSON; what is no string only ends the dragging. */
export function dropOnList(state: FeaturedState, data: unknown): void {
  state.isDraggingOverList.set(false);
  if (typeof data !== "string") return;
  if (!state.isListLoaded.get()) {
    error(STR_NOT_LOADED);
    return;
  }
  const asset = parseAsset(state, data);
  if (asset === undefined) {
    error(STR_KIND[state.kind].invalidError);
    return;
  }
  if (state.featuredAssets.get().some((featured) => featuredId(featured) === featuredId(asset))) {
    error(STR_KIND[state.kind].duplicateError);
    return;
  }
  state.featuredAssets.update((assets) => [...assets, asset]);
  updateFeatured(state);
}

/** `element` is the card, which keeps its place under the pointer. */
export function startDrag(state: FeaturedState, asset: Asset, element: Element, x: number, y: number): void {
  state.drag.set(Drag.newAnchorElementResize(x, y, element, true, asset));
}

/** on_pointer_up */
export function endDrag(state: FeaturedState, drag: Drag<Asset>, x: number, y: number): void {
  drag.triggerDropEvent(x, y, JSON.stringify(drag.data));
  state.drag.set(null);
}
