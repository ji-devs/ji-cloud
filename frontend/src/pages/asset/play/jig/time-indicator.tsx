// The indicator of one timer: it shows the time and buzzes at 10 seconds
// (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:729-765). Consumers: jig-player. Cases: indicators.test.tsx.
import type { JSX } from "@solidjs/web";
import { routedEffect } from "../../../../lib/routed";
import { JigPlayTimerIndicator, type JigPlayTimerIndicatorHandle } from "./jig-play-timer-indicator";
import { BUZZ_AT_SECONDS, timerText, type Timer } from "./timer";

export interface TimeIndicatorProps {
  /** Read once. */
  timer: Timer;
}

export function TimeIndicator(props: TimeIndicatorProps): JSX.Element {
  const { time } = props.timer;
  let indicator: JigPlayTimerIndicatorHandle | undefined;
  routedEffect(
    () => time.signal() === BUZZ_AT_SECONDS,
    (isBuzzing) => {
      if (isBuzzing) indicator?.buzz();
    },
  );
  return <JigPlayTimerIndicator value={timerText(time.signal())} handle={(api) => (indicator = api)} />;
}
