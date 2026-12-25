// A number between 0 and 1 that moves in time: the part of dominator 0.5.31's MutableAnimation the player uses.
//
// Owns: createAnimation and the easing of the hotspots. ui/animation/fade.ts is another one: it runs once and cannot
// turn back. The time runs from the first animation frame.
// Consumers: activities/common/hotspot, activities/puzzle. Cases: animation.test.ts.
import { createMutable } from "../../../../lib/mutable";

export interface Animation {
  /** The value now, untracked. */
  get(): number;
  /** The tracked read. */
  readonly signal: () => number;
  /** Moves to `end` at the speed of the whole way in `duration`; nothing when `end` is the target already. */
  animateTo(end: number): void;
  /** Goes to `end` at once. */
  jumpTo(end: number): void;
}

/** `duration` in ms from 0 to 1; a shorter way takes as much less. `onValue` runs at each new value, in its frame. */
export function createAnimation(duration: number, onValue?: (value: number) => void): Animation {
  const value = createMutable(0);
  let target = 0;
  let frame: number | undefined;

  const stop = (): void => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };
  const change = (next: number): void => {
    if (next === value.get()) return;
    value.set(next);
    onValue?.(next);
  };

  return {
    get: value.get,
    signal: value.signal,
    animateTo: (end) => {
      if (end === target) return;
      target = end;
      stop();
      const start = value.get();
      if (start === end) return;
      const wayDuration = Math.abs(end - start) * duration;
      let startTime: number | undefined;
      const step = (time: number): void => {
        startTime ??= time;
        const progress = (time - startTime) / wayDuration;
        frame = progress >= 1 ? undefined : requestAnimationFrame(step);
        change(progress >= 1 ? end : start + progress * (end - start));
      };
      frame = requestAnimationFrame(step);
    },
    jumpTo: (end) => {
      stop();
      target = end;
      change(end);
    },
  };
}

const cubic = (p: number): number => p * p * p;

/** easing::in_out(p, easing::cubic). */
export function easeInOutCubic(p: number): number {
  return p <= 0.5 ? cubic(p * 2) / 2 : 1 - cubic((1 - p) * 2) / 2;
}
