// What the community pages share (frontend/apps/crates/entry/community/src/{state,actions}.rs).
//
// Consumers: router, circle-details. Cases: router.test.tsx.
import type { UserProfile } from "../../contract/index";
import { createMutable, type Mutable } from "../../lib/mutable";
import { goTo } from "../../lib/routes";
import { getUser } from "../../lib/user";

export interface CommunityState {
  /** The text of the search box. */
  readonly q: Mutable<string>;
  /** The user as the page started, with the circles joined and left on a circle's page since. */
  readonly user: Mutable<UserProfile | null>;
}

export function createCommunityState(): CommunityState {
  return { q: createMutable(""), user: createMutable(getUser()) };
}

/**
 * Legacy behavior: an empty search is run too (frontend/apps/crates/entry/community/src/actions.rs:8-13,
 * PB-Q-community-04), and the search already shown is not run again (actions.rs:12, PB-Q-community-05).
 */
export function onSearchClick(state: CommunityState): void {
  goTo({ Community: { Search: { q: state.q.get() } } });
}
