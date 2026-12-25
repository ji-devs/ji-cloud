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

// Legacy behavior: the search goes out without the account, and one that does not reach the server is a crash
// (featured_assets/actions.rs:40,56, PB-Q-admin-curation-51).
async function find(state: FeaturedState, run: Run, client: Client): Promise<Found | null> {
  const query = jigSearchQuery(state.selected, state.nextPage.get());
  state.activeQuery.set(state.selected.query.get());
  if (state.kind === "Jigs") {
    const answer = toastOnErr(await run(client.noAuth("jig.Search", {}, query)));
    return answer.ok ? { assets: answer.value.jigs.map((jig) => ({ jig })), total: answer.value.totalJigCount } : null;
  }
  const answer = toastOnErr(await run(client.noAuth("playlist.Search", {}, query)));
  return answer.ok ? { assets: answer.value.playlists.map((playlist) => ({ playlist })), total: answer.value.totalPlaylistCount } : null;
}

/** The next page of what the bar says now, added to the results. */
// Legacy behavior: "See more" too takes the words, ages and language of the bar as they are, searched for or not
// (featured_assets/actions.rs:34-38, PB-Q-admin-curation-56).
export function search(state: FeaturedState): void {
  state.loader.load(async (run, client) => {
    const found = await find(state, run, client);
    if (found === null) return;
    state.searchResults.update((results) => [...results, ...found.assets]);
    state.totalCount.set(found.total);
    state.nextPage.update((page) => page + 1);
  });
}

/** The bar's own search: from the first page. */
export function searchAnew(state: FeaturedState): void {
  state.nextPage.set(0);
  state.searchResults.set([]);
  search(state);
}

// Legacy behavior: the loaded assets are added behind what was dropped before they came
// (featured_assets/actions.rs:97, PB-Q-admin-curation-53).
export function loadFeatured(state: FeaturedState): void {
  spawn(async (run, client) => {
    if (state.kind === "Jigs") {
      const answer = toastOnErr(await run(client.withAuth("jig.Featured", {})));
      if (answer.ok) state.featuredAssets.update((assets) => [...assets, ...answer.value.jigs.map((jig) => ({ jig }))]);
    } else {
      const answer = toastOnErr(await run(client.withAuth("playlist.Featured", {})));
      if (answer.ok) state.featuredAssets.update((assets) => [...assets, ...answer.value.playlists.map((playlist) => ({ playlist }))]);
    }
  });
}

// Legacy behavior: a list that could not be saved stays on the page, and quick changes are saved side by side, in any
// order (featured_assets/actions.rs:101-145, PB-Q-admin-curation-49).
function updateFeatured(state: FeaturedState): void {
  spawn(async (run, client) => {
    const assets = state.featuredAssets.get();
    if (!assets.every((asset) => isOfKind(state, asset))) {
      error(STR_KIND[state.kind].invalidError);
      return;
    }
    const ids = assets.map(featuredId);
    if (state.kind === "Jigs") toastOnErr(await run(client.withAuth("jig.FeaturedUpdate", {}, { jigs: ids })));
    else toastOnErr(await run(client.withAuth("playlist.FeaturedUpdate", {}, { playlists: ids })));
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

/** on_pointer_down: `element` is what the pointer is on, which the dragged card keeps under the pointer. */
export function startDrag(state: FeaturedState, asset: Asset, element: Element, x: number, y: number): void {
  state.drag.set(Drag.newAnchorElementResize(x, y, element, true, asset));
}

/** on_pointer_up */
export function endDrag(state: FeaturedState, drag: Drag<Asset>, x: number, y: number): void {
  drag.triggerDropEvent(x, y, JSON.stringify(drag.data));
  state.drag.set(null);
}
