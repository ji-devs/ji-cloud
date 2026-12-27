// The gallery's state (frontend/apps/crates/entry/asset/edit/src/gallery/state.rs). One per mounted gallery.
import type { Asset, AssetId, AssetType } from "../../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../../lib/mutable";

/** The filter. "AiCreations", the JIGs that the user built with the AI Creator, is only for JIGs. */
export type VisibleAssets = "All" | "Published" | "Draft" | "AiCreations";
export const VISIBLE_ASSETS: readonly VisibleAssets[] = ["All", "Published", "Draft", "AiCreations"];

export interface GalleryState {
  readonly assetType: AssetType;
  readonly loader: AsyncLoader;
  readonly assets: Mutable<readonly Asset[]>;
  /** The words of the search; "" shows all assets. */
  readonly query: Mutable<string>;
  /** How many assets the pages hold in all; null until the first page is in. */
  readonly totalAssetCount: Mutable<number | null>;
  /** The page "See more" asks for. */
  readonly nextPage: Mutable<number>;
  readonly visibleAssets: Mutable<VisibleAssets>;
  /** The asset the delete question is about. */
  readonly confirmDelete: Mutable<AssetId | null>;
  /** The asset in the player popup. */
  readonly playAsset: Mutable<AssetId | null>;
}

export function createGalleryState(assetType: AssetType, visibleAssets: VisibleAssets = "All"): GalleryState {
  return {
    assetType,
    loader: createAsyncLoader(),
    assets: createMutable<readonly Asset[]>([]),
    query: createMutable(""),
    totalAssetCount: createMutable<number | null>(null),
    nextPage: createMutable(0),
    visibleAssets: createMutable<VisibleAssets>(visibleAssets),
    confirmDelete: createMutable<AssetId | null>(null),
    playAsset: createMutable<AssetId | null>(null),
  };
}

/** Whether "See more" shows. */
export function hasMore(state: Pick<GalleryState, "assets" | "totalAssetCount">): boolean {
  const total = state.totalAssetCount.signal();
  return total !== null && state.assets.signal().length < total;
}

/** Whether to say that the AI Creator has built nothing that fits. */
export function hasNoAiCreations(state: GalleryState): boolean {
  return state.visibleAssets.signal() === "AiCreations" && state.totalAssetCount.signal() !== null && state.assets.signal().length === 0 && !state.loader.isLoading();
}
