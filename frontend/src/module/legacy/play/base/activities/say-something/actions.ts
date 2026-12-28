// When Say Something goes on (entry/module/legacy/play/src/base/activities/say_something/actions.rs).
// Consumers: state.ts. Cases: say-something.test.tsx.
import { SLIDE_MIN_TIME_MS } from "../../../config";
import { allowStageClick, jump } from "../../actions";
import { playClip, playClipOnEnded } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import type { SaySomething } from "./state";

/** A click that no sticker took. A slide that waits for the end of a sound it doesn't have goes on with it too. */
export function clickSlide(state: SaySomething): void {
  const { advance_trigger: trigger, audio_filename: file } = state.raw;
  if (trigger === "tap" || file === undefined) goOn(state);
}

export function start(state: SaySomething): void {
  const { base, raw } = state;
  allowStageClick(base);
  if (raw.audio_filename === undefined) return;
  if (raw.advance_trigger === "tap") {
    playClip(base.audio, activityMediaUrl(base, raw.audio_filename));
    return;
  }
  const startTime = performance.now();
  // A sound that is short or can't play still leaves time to see the slide.
  playClipOnEnded(base.audio, activityMediaUrl(base, raw.audio_filename), () => {
    setTimeout(() => goOn(state), Math.max(0, SLIDE_MIN_TIME_MS - (performance.now() - startTime)));
  });
}

function goOn({ base, raw }: SaySomething): void {
  jump(base, raw.advance_index);
}
