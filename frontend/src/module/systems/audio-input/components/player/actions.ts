// The playback position of the audio input as a percentage (components/src/audio/input/components/player/actions.rs).
// Consumer: player.tsx. Cases: actions.test.ts.

/** `(current / total) * 100.0` cut to an i32: 0 while the duration is not known (NaN). */
export function timeToPercent(total: number, current: number): number {
  const percent = (current / total) * 100;
  return Number.isNaN(percent) ? 0 : Math.trunc(percent);
}
