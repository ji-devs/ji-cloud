// The flight of a found card from its place on the board to the sidebar.
//
// Owns: entry/module/memory/play/src/base/card/animation.rs and the part of dominator 0.5.31's MutableAnimation it
// uses: the time runs from the first animation frame, not from the start. x and y are in rem from the stage's corner.
// Consumers: card/state.ts, sidebar/. Cases: animation.test.ts.
import { createMutable, type Mutable } from "../../../../../../lib/mutable";
import { getElementPosRem, getResizeInfo } from "../../../../../../lib/stage";
import type { Side } from "../../../../../groups/cards/lookup";
import { TRANISITION_DURATION } from "../../../config";

// Legacy behavior: entry/module/memory/play/src/base/card/animation.rs:38-47 (PB-Q-memory-24): the destination is
// fixed here, and the DEST_* constants of config.ts have no effect.
const DEST = { left: { x: -5, y: -25 }, right: { x: 175, y: -5 } } as const;
const DEST_SCALE = 0.65;

export interface AnimationState {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly finished: boolean;
}

export interface Animation {
  readonly state: Mutable<AnimationState>;
}

function cubic(p: number): number {
  return p * p * p;
}

/** easing::in_out(p, easing::cubic). */
export function easeInOutCubic(p: number): number {
  return p <= 0.5 ? cubic(p * 2) / 2 : 1 - cubic((1 - p) * 2) / 2;
}

/** Percentage::range_inclusive. */
function between(t: number, from: number, to: number): number {
  return from + t * (to - from);
}

/** The place at `progress` (0 to 1) of the way, before easing. */
export function animationStateAt(progress: number, orig: readonly [number, number], side: Side): AnimationState {
  const t = easeInOutCubic(progress);
  return {
    x: between(t, orig[0], DEST[side].x),
    y: between(t, orig[1], DEST[side].y),
    scale: between(t, 1, DEST_SCALE),
    finished: t === 1,
  };
}

/** Starts at once and runs to the end: nothing ever stops it. */
export function startCardAnimation(element: Element, side: Side): Animation {
  const orig = getElementPosRem(getResizeInfo(), element);
  const state = createMutable(animationStateAt(0, orig, side));
  let start: number | undefined;
  const step = (time: number): void => {
    start ??= time;
    const progress = Math.min((time - start) / TRANISITION_DURATION, 1);
    state.set(animationStateAt(progress, orig, side));
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return { state };
}
