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
  /** Ends the countdown for good: it reports nothing any more. */
  stop(): void;
}

/**
 * Starts counting at once.
 * The caller stops it when another module or another timer takes its place.
 * @param onDone called once, when the time reaches 0
 */
export function startTimer(seconds: number, onDone: () => void): Timer {
  let interval: ReturnType<typeof setInterval> | undefined;
  const timer: Timer = { time: createMutable(seconds), paused: false, stop: () => clearInterval(interval) };
  if (seconds === 0) {
    onDone();
    return timer;
  }
  interval = setInterval(() => {
    if (timer.paused || timer.time.update((time) => time - 1) !== 0) return;
    timer.stop();
    onDone();
  }, TICK_MS);
  return timer;
}

/** The text of the indicator: minutes, and seconds with two digits. */
export function timerText(time: number): string {
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
}
