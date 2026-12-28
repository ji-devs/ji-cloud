// Say Something: a sound, and the next slide after it or after a tap.
//
// Owns: entry/module/legacy/play/src/base/activities/say_something/state.rs.
// Consumers: say-something.tsx, actions.ts. Cases: say-something.test.tsx.
import type { SaySomething as RawSaySomething } from "../../../../../../contract/index";
import type { Base } from "../../state";
import { clickSlide, start } from "./actions";

export interface SaySomething {
  readonly base: Base;
  readonly raw: RawSaySomething;
}

export function createSaySomething(base: Base, raw: RawSaySomething): SaySomething {
  const state: SaySomething = { base, raw };
  // After every sticker: a tap on a picture goes on too, unless the picture does something itself.
  base.stageClickListeners.push(() => {
    clickSlide(state);
    return "Stop";
  });
  base.startListeners.push(() => start(state));
  return state;
}
