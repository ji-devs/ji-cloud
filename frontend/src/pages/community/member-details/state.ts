// What a member's page shows (frontend/apps/crates/entry/community/src/member_details/state.rs).
//
// Consumers: member-details, its actions and popups. Cases: member-details.test.tsx.
import type { AssetId, Circle, CourseResponse, JigResponse, PlaylistResponse, PublicUser, ResourceResponse, UserId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

/** The first page of a kind of things, and how many there are; null until loaded. */
export type Listing<T> = { readonly items: readonly T[]; readonly count: number } | null;

export type ActivePopup = "About" | "Bio" | "Image";

export interface MemberDetailsState {
  readonly memberId: UserId;
  readonly member: Mutable<PublicUser | null>;
  readonly isFollowing: Mutable<boolean | null>;
  /**
   * Legacy behavior: one for the page's data, following and saving, so that an early click stops what still loads
   * (member_details/actions.rs:33-40, PB-Q-community-31).
   */
  readonly loader: AsyncLoader;
  readonly jigs: Mutable<Listing<JigResponse>>;
  readonly playlists: Mutable<Listing<PlaylistResponse>>;
  readonly resources: Mutable<Listing<ResourceResponse>>;
  readonly courses: Mutable<Listing<CourseResponse>>;
  readonly circles: Mutable<Listing<Circle>>;
  readonly following: Mutable<Listing<PublicUser>>;
  readonly followers: Mutable<Listing<PublicUser>>;
  readonly playAsset: Mutable<AssetId | null>;
  readonly activePopup: Mutable<ActivePopup | null>;
}

export function createMemberDetailsState(memberId: UserId): MemberDetailsState {
  const listing = <T>(): Mutable<Listing<T>> => createMutable<Listing<T>>(null);
  return {
    memberId,
    member: createMutable<PublicUser | null>(null),
    isFollowing: createMutable<boolean | null>(null),
    loader: createAsyncLoader(),
    jigs: listing(),
    playlists: listing(),
    resources: listing(),
    courses: listing(),
    circles: listing(),
    following: listing(),
    followers: listing(),
    playAsset: createMutable<AssetId | null>(null),
    activePopup: createMutable<ActivePopup | null>(null),
  };
}
