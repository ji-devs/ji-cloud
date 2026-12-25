// The featured JIGs or playlists: the list, the search beside it and the card that is dragged from one to the other
// (frontend/apps/crates/entry/admin/src/featured_assets/state.rs).
//
// Consumers: featured-assets.tsx and its parts. Cases: featured-assets.test.tsx.
import type { Asset, AssetId, JigSearchQuery } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import type { Drag } from "../../../lib/drag";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createSearchSelected, type SearchSelected } from "../../../ui/asset-search-bar/search-selected";

export type FeaturedKind = "Jigs" | "Playlists";

interface FeaturedKindTexts {
  readonly instructions: string;
  readonly duplicateError: string;
  readonly invalidError: string;
}

export const STR_KIND: Readonly<Record<FeaturedKind, FeaturedKindTexts>> = {
  Jigs: {
    instructions: "Drag in JIGs",
    duplicateError: "Jig already in featured list",
    invalidError: "Featured JIGs must contain only JIGs",
  },
  Playlists: {
    instructions: "Drag in playlists",
    duplicateError: "Playlist already in featured list",
    invalidError: "Featured playlists must contain only playlists",
  },
};

export interface FeaturedState {
  readonly kind: FeaturedKind;
  readonly selected: SearchSelected;
  readonly loader: AsyncLoader;
  /** The results of all pages so far. */
  readonly searchResults: Mutable<readonly Asset[]>;
  readonly nextPage: Mutable<number>;
  /** The words that the shown results are for. */
  readonly activeQuery: Mutable<string>;
  /** What the shown results were asked with. */
  readonly searched: { query: JigSearchQuery };
  readonly totalCount: Mutable<number>;
  /** The card being dragged; each drag is a new object. */
  readonly drag: Mutable<Drag<Asset> | null>;
  /** The asset playing over the page. */
  readonly playAsset: Mutable<AssetId | null>;
  readonly featuredAssets: Mutable<readonly Asset[]>;
  readonly isListLoaded: Mutable<boolean>;
  readonly hasListFailed: Mutable<boolean>;
  /** The list as the server has it, and whether it is being saved, or has changed since. */
  readonly saves: { saved: readonly Asset[]; isRunning: boolean; isBehind: boolean };
  readonly isDraggingOverList: Mutable<boolean>;
}

export function createFeaturedState(kind: FeaturedKind): FeaturedState {
  return {
    kind,
    selected: createSearchSelected(),
    loader: createAsyncLoader(),
    searchResults: createMutable<readonly Asset[]>([]),
    nextPage: createMutable(0),
    activeQuery: createMutable(""),
    searched: { query: {} },
    totalCount: createMutable(0),
    drag: createMutable<Drag<Asset> | null>(null),
    playAsset: createMutable<AssetId | null>(null),
    featuredAssets: createMutable<readonly Asset[]>([]),
    isListLoaded: createMutable(false),
    hasListFailed: createMutable(false),
    saves: { saved: [], isRunning: false, isBehind: false },
    isDraggingOverList: createMutable(false),
  };
}
