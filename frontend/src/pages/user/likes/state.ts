// The state of the page of liked assets (frontend/apps/crates/entry/user/src/likes/{state,liked_section/state}.rs).
import type { Asset, AssetId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

/** Courses cannot be liked, so there is no section for them (liked_section/actions/mod.rs:25, PB-Q-user-account-33). */
export type LikedKind = "jig" | "resource" | "playlist";

export interface LikedSectionState {
  readonly kind: LikedKind;
  /** Of "See more" alone; the first page is asked for without it. */
  readonly loader: AsyncLoader;
  readonly list: Mutable<readonly Asset[]>;
  readonly total: Mutable<number>;
  readonly nextPage: Mutable<number>;
  /** That of the first page; only a list that fits on one page has fewer. */
  readonly pageSize: Mutable<number>;
  /** The ids that are being unliked. */
  readonly unliking: Set<string>;
}

export interface LikesState {
  readonly jigs: LikedSectionState;
  readonly resources: LikedSectionState;
  readonly playlists: LikedSectionState;
  /** The asset in the player's popup. */
  readonly playAsset: Mutable<AssetId | null>;
}

function createSection(kind: LikedKind): LikedSectionState {
  return {
    kind,
    loader: createAsyncLoader(),
    list: createMutable<readonly Asset[]>([]),
    total: createMutable(0),
    nextPage: createMutable(0),
    pageSize: createMutable(0),
    unliking: new Set(),
  };
}

export function createLikesState(): LikesState {
  return {
    jigs: createSection("jig"),
    resources: createSection("resource"),
    playlists: createSection("playlist"),
    playAsset: createMutable<AssetId | null>(null),
  };
}
