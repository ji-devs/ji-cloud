// What a circle's page shows (frontend/apps/crates/entry/community/src/circle_details/state.rs).
//
// Consumers: circle-details, its actions and popups. Cases: circle-details.test.tsx.
import type { Circle, CircleId, PublicUser } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import type { CommunityState } from "../state";

export type ActivePopup = "About" | "Name" | "Image";

export interface CircleDetailsState {
  readonly circleId: CircleId;
  readonly community: CommunityState;
  readonly circle: Mutable<Circle | null>;
  readonly joined: Mutable<boolean | null>;
  readonly members: Mutable<readonly PublicUser[]>;
  readonly loader: AsyncLoader;
  readonly activePopup: Mutable<ActivePopup | null>;
  readonly urlCopied: Mutable<boolean>;
  /** The question before deleting is unanswered, and the circle cannot be changed (actions.rs:127, PB-Q-community-48). */
  readonly isAskingToDelete: Mutable<boolean>;
}

export function createCircleDetailsState(community: CommunityState, circleId: CircleId): CircleDetailsState {
  return {
    circleId,
    community,
    circle: createMutable<Circle | null>(null),
    joined: createMutable<boolean | null>(null),
    members: createMutable<readonly PublicUser[]>([]),
    loader: createAsyncLoader(),
    activePopup: createMutable<ActivePopup | null>(null),
    urlCopied: createMutable(false),
    isAskingToDelete: createMutable(false),
  };
}
