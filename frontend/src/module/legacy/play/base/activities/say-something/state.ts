// Say Something: a sound, and the next slide after it or after a tap.
//
// Owns: entry/module/legacy/play/src/base/activities/say_something/state.rs.
// Consumers: say-something.tsx, actions.ts. Cases: say-something.test.tsx.
import type { SaySomething as RawSaySomething } from "../../../../../../contract/index";
import type { Base } from "../../state";
import { clickGround, start } from "./actions";

export interface SaySomething {
  readonly base: Base;
  readonly raw: RawSaySomething;
}

// Legacy behavior: entry/module/legacy/play/src/base/activities/say_something/state.rs:17 (PB-Q-legacy-08): only a click on the ground counts, not one on a sticker, and it
// counts before the start too.
export function createSaySomething(base: Base, raw: RawSaySomething): SaySomething {
  const state: SaySomething = { base, raw };
  base.bgClickListener = () => clickGround(state);
  base.startListeners.push(() => start(state));
  return state;
}
