// What a circle's page shows (frontend/apps/crates/entry/community/src/circle_details/state.rs).
//
// Consumers: circle-details, its actions and popups. Cases: circle-details.test.tsx.
import type { Circle, CircleId, PublicUser } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createListing, type Listing } from "../listing";
import { orFail } from "../request-failed";
import type { CommunityState } from "../state";

const MEMBERS_AT_A_TIME = 20;

export type ActivePopup = "About" | "Name" | "Image";

export interface CircleDetailsState {
  readonly circleId: CircleId;
  readonly community: CommunityState;
  readonly circle: Mutable<Circle | null>;
  readonly joined: Mutable<boolean | null>;
  readonly members: Listing<PublicUser>;
  readonly loader: AsyncLoader;
  readonly activePopup: Mutable<ActivePopup | null>;
}

export function createCircleDetailsState(community: CommunityState, circleId: CircleId): CircleDetailsState {
  const activePopup = createMutable<ActivePopup | null>(null);
  return {
    circleId,
    community,
    circle: createMutable<Circle | null>(null),
    joined: createMutable<boolean | null>(null),
    members: createListing<PublicUser>(
      MEMBERS_AT_A_TIME,
      async (paging, run, client) => {
        const { users, totalUserCount } = orFail(await run(client.withAuth("user.public_user.BrowsePublicUser", {}, { circles: circleId, ...paging })));
        return { items: users, total: totalUserCount };
      },
      () => activePopup.get() !== null,
    ),
    loader: createAsyncLoader(),
    activePopup,
  };
}
