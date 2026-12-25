// The state of the school plan's first page (frontend/apps/crates/entry/user/src/school_start/state.rs).
import type { RoutePlanType, UserProfile } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface SchoolStartState {
  readonly planType: RoutePlanType;
  readonly promo: string | null;
  readonly loader: AsyncLoader;
  readonly name: Mutable<string>;
  /** Null: the request leaves the location out. A `value` of null, from a place Google does not give, is sent. */
  readonly location: Mutable<{ readonly value: unknown } | null>;
}

export function createSchoolStartState(user: UserProfile, planType: RoutePlanType, promo: string | null): SchoolStartState {
  return {
    planType,
    promo,
    loader: createAsyncLoader(),
    name: createMutable(user.organization ?? ""),
    location: createMutable<{ readonly value: unknown } | null>(user.location == null ? null : { value: user.location }),
  };
}
