// What a member's page shows (frontend/apps/crates/entry/community/src/member_details/state.rs).
//
// Consumers: member-details, its actions and popups. Cases: member-details.test.tsx.
import type { AssetId, Circle, Client, CourseResponse, JigResponse, PlaylistResponse, PublicUser, ResourceResponse, UserId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader, type Run } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createListing, type Listing } from "../listing";
import { orFail } from "../request-failed";

const ITEMS_AT_A_TIME = 20;

export type ActivePopup = "About" | "Bio" | "Image";

export interface MemberDetailsState {
  readonly memberId: UserId;
  readonly member: Mutable<PublicUser | null>;
  readonly isFollowing: Mutable<boolean | null>;
  /** Who they are. */
  readonly loader: AsyncLoader;
  readonly followLoader: AsyncLoader;
  readonly saveLoader: AsyncLoader;
  readonly jigs: Listing<JigResponse>;
  readonly playlists: Listing<PlaylistResponse>;
  readonly resources: Listing<ResourceResponse>;
  readonly courses: Listing<CourseResponse>;
  readonly circles: Listing<Circle>;
  readonly following: Listing<PublicUser>;
  readonly followers: Listing<PublicUser>;
  readonly playAsset: Mutable<AssetId | null>;
  readonly activePopup: Mutable<ActivePopup | null>;
}

export function createMemberDetailsState(memberId: UserId): MemberDetailsState {
  const activePopup = createMutable<ActivePopup | null>(null);
  type Paging = { readonly page: number; readonly pageLimit: number };
  const listing = <T extends { readonly id: string }>(browse: (paging: Paging, run: Run, client: Client) => Promise<{ items: readonly T[]; total: number }>): Listing<T> =>
    createListing<T>(ITEMS_AT_A_TIME, browse, () => activePopup.get() !== null);
  const made = { authorId: memberId, draftOrLive: "live" } as const;
  const path = { user_id: memberId };
  return {
    memberId,
    member: createMutable<PublicUser | null>(null),
    isFollowing: createMutable<boolean | null>(null),
    loader: createAsyncLoader(),
    followLoader: createAsyncLoader(),
    saveLoader: createAsyncLoader(),
    jigs: listing(async (paging, run, client) => {
      const { jigs, totalJigCount } = orFail(await run(client.withAuth("jig.Browse", {}, { ...made, ...paging })));
      return { items: jigs, total: totalJigCount };
    }),
    playlists: listing(async (paging, run, client) => {
      const { playlists, totalPlaylistCount } = orFail(await run(client.withAuth("playlist.Browse", {}, { ...made, ...paging })));
      return { items: playlists, total: totalPlaylistCount };
    }),
    resources: listing(async (paging, run, client) => {
      const { resources, totalResourceCount } = orFail(await run(client.withAuth("resource.Browse", {}, { ...made, ...paging })));
      return { items: resources, total: totalResourceCount };
    }),
    courses: listing(async (paging, run, client) => {
      const { courses, totalCourseCount } = orFail(await run(client.withAuth("course.Browse", {}, { ...made, ...paging })));
      return { items: courses, total: totalCourseCount };
    }),
    circles: listing(async (paging, run, client) => {
      const { circles, totalCircleCount } = orFail(await run(client.withAuth("circle.Browse", {}, { users: memberId, ...paging })));
      return { items: circles, total: totalCircleCount };
    }),
    following: listing(async (paging, run, client) => {
      const { followings, totalFollowingCount } = orFail(await run(client.withAuth("user.public_user.BrowseFollowing", path, paging)));
      return { items: followings, total: totalFollowingCount };
    }),
    followers: listing(async (paging, run, client) => {
      const { followers, totalFollowerCount } = orFail(await run(client.withAuth("user.public_user.BrowseFollowers", path, paging)));
      return { items: followers, total: totalFollowerCount };
    }),
    playAsset: createMutable<AssetId | null>(null),
    activePopup,
  };
}
