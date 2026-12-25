// When Say Something goes on (entry/module/legacy/play/src/base/activities/say_something/actions.rs).
// Consumers: state.ts. Cases: say-something.test.tsx.
import { allowStageClick, jump } from "../../actions";
import { playClipOnEnded } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import type { SaySomething } from "./state";

export function clickGround(state: SaySomething): void {
  if (state.raw.advance_trigger === "tap") goOn(state);
}

export function start(state: SaySomething): void {
  const { base, raw } = state;
  allowStageClick(base);
  if (raw.audio_filename === undefined) return;
  playClipOnEnded(base.audio, activityMediaUrl(base, raw.audio_filename), () => {
    if (raw.advance_trigger === "audio_end") goOn(state);
  });
}

function goOn({ base, raw }: SaySomething): void {
  jump(base, raw.advance_index);
}
