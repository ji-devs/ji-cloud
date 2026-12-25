// The countdown of a module, as the player shows it and tells the module about it.
//
// Consumers: jig/actions. Cases: timer.test.ts.
import { createMutable, type Mutable } from "../../../../lib/mutable";

/** How often a timer counts down, in ms. */
export const TICK_MS = 1_000;

/** The value at which the indicator buzzes, in seconds. */
export const BUZZ_AT_SECONDS = 10;

export interface Timer {
  /** The seconds shown. */
  readonly time: Mutable<number>;
  /** While true a tick changes nothing. */
  paused: boolean;
}

/**
 * Starts counting at once.
 * The old timer began one second above `seconds`, but its stream signal ran once for its initial value too, which took
 * that second off before anything was shown (frontend/apps/crates/entry/asset/play/src/jig/timer.rs:15,25-35).
 * Legacy behavior: nothing stops the interval, so a timer the player has replaced goes on and still reports its end
 * (frontend/apps/crates/entry/asset/play/src/jig/timer.rs:22-43, PB-Q-asset-play-04), to whichever module is open by
 * then (frontend/apps/crates/entry/asset/play/src/jig/actions.rs:432-437, PB-T070-play-timer-done-stray).
 * @param onDone called once, when the time reaches 0
 */
export function startTimer(seconds: number, onDone: () => void): Timer {
  const timer: Timer = { time: createMutable(seconds), paused: false };
  if (seconds === 0) onDone();
  setInterval(() => {
    if (timer.paused || timer.time.get() === 0) return;
    if (timer.time.update((time) => time - 1) === 0) onDone();
  }, TICK_MS);
  return timer;
}

/** The text of the indicator: minutes, and seconds with two digits. */
export function timerText(time: number): string {
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
}
