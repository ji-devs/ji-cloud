// How a wheel turns: a ring of letters around a star, each turned by dragging, flicking, tapping, the keyboard or a spin.
//
// Owns: the two angles, the animation and the pointer. What the parts stand for is the kind's.
// `ring` and `star` count steps, so a whole number is at rest and can lie outside the wheel's size after full turns.
// Consumers: module/groups/wheel and the wheel kinds. Cases: turning.test.ts.
import { createMutable, type Mutable } from "../../../lib/mutable";

const FULL = 360;
/** Less than this is a tap, in degrees. */
const TAP_DEGREES = 3;
/** A let-go faster than this goes on turning, in degrees per millisecond. */
const FLICK_SPEED = 0.25;
/** How long a flick's speed carries the ring, in milliseconds. */
const FLICK_CARRY_MS = 220;

const STEP_MS = 380;
const SNAP_MS = 260;
const FLICK_MS = 1_400;
const SPIN_MS = 2_600;

export type Zone = "ring" | "star" | "hub";

export interface TurningOptions {
  readonly ringSize: number;
  readonly starSize: number;
  /** The wheel came to rest after it was turned. */
  readonly onSettled: () => void;
}

interface Drag {
  readonly pointerId: number;
  readonly zone: Zone;
  readonly startAngle: number;
  angle: number;
  time: number;
  /** Degrees turned since the start, more than a full turn included. */
  turned: number;
  farthest: number;
  /** Degrees per millisecond. */
  speed: number;
}

export interface Turning extends TurningOptions {
  readonly ring: Mutable<number>;
  readonly star: Mutable<number>;
  /** The wheel turns, by itself or under a finger. */
  readonly isMoving: Mutable<boolean>;
  /** A spin is on, which a button waits for. */
  readonly isSpinning: Mutable<boolean>;
  frame: number | undefined;
  drag: Drag | undefined;
}

export function createTurning(options: TurningOptions): Turning {
  return {
    ...options,
    ring: createMutable(0),
    star: createMutable(0),
    isMoving: createMutable(false),
    isSpinning: createMutable(false),
    frame: undefined,
    drag: undefined,
  };
}

const modulo = (value: number, size: number): number => ((value % size) + size) % size;
const indexAt = (steps: number, size: number): number => modulo(Math.round(steps), size);

export const ringStep = ({ ringSize }: Turning): number => FULL / ringSize;
export const starStep = ({ starSize }: Turning): number => FULL / starSize;

/** What is under the pointer of the wheel now. */
export const ringIndex = (turning: Turning): number => indexAt(turning.ring.get(), turning.ringSize);
export const starIndex = (turning: Turning): number => indexAt(turning.star.get(), turning.starSize);
/** Reactive. */
export const ringIndexSignal = (turning: Turning): number => indexAt(turning.ring.signal(), turning.ringSize);
export const starIndexSignal = (turning: Turning): number => indexAt(turning.star.signal(), turning.starSize);

/** The shorter way round. */
function shortest(from: number, to: number, size: number): number {
  const steps = modulo(to - from, size);
  return steps > size / 2 ? steps - size : steps;
}

const wantsLessMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const easeOut = (part: number): number => 1 - (1 - part) ** 3;

/** Stops the animation where it is. Also for when the wheel goes away. */
export function stop(turning: Turning): void {
  if (turning.frame !== undefined) cancelAnimationFrame(turning.frame);
  turning.frame = undefined;
  turning.isMoving.setNeq(false);
  turning.isSpinning.setNeq(false);
}

function animate(turning: Turning, ring: number, star: number, duration: number): void {
  stop(turning);
  const settle = (): void => {
    turning.ring.set(ring);
    turning.star.set(star);
    stop(turning);
    turning.onSettled();
  };
  if (wantsLessMotion()) {
    settle();
    return;
  }
  const [fromRing, fromStar, start] = [turning.ring.get(), turning.star.get(), performance.now()];
  turning.isMoving.set(true);
  const draw = (): void => {
    const part = Math.min(1, (performance.now() - start) / duration);
    if (part === 1) {
      settle();
      return;
    }
    turning.ring.set(fromRing + (ring - fromRing) * easeOut(part));
    turning.star.set(fromStar + (star - fromStar) * easeOut(part));
    turning.frame = requestAnimationFrame(draw);
  };
  turning.frame = requestAnimationFrame(draw);
}

/** Turns the shorter way; an absent index leaves that part where it is. */
export function turnTo(turning: Turning, to: { readonly ring?: number | undefined; readonly star?: number | undefined }, duration = STEP_MS): void {
  const ring = Math.round(turning.ring.get());
  const star = Math.round(turning.star.get());
  animate(
    turning,
    ring + (to.ring === undefined ? 0 : shortest(ring, to.ring, turning.ringSize)),
    star + (to.star === undefined ? 0 : shortest(star, to.star, turning.starSize)),
    duration,
  );
}

/** One place on; 1 is the next one in the order of the parts. */
export function turnBy(turning: Turning, part: "ring" | "star", places: 1 | -1): void {
  turnTo(turning, part === "ring" ? { ring: ringIndex(turning) + places } : { star: starIndex(turning) + places });
}

/** A full turn and on to the given places. The ring turns the way Hebrew is read. */
export function spinTo(turning: Turning, ring: number, star: number): void {
  const [fromRing, fromStar] = [Math.round(turning.ring.get()), Math.round(turning.star.get())];
  const { ringSize, starSize } = turning;
  animate(turning, fromRing - modulo(fromRing - ring, ringSize) - ringSize, fromStar - modulo(fromStar - star, starSize) - starSize, SPIN_MS);
  if (turning.frame !== undefined) turning.isSpinning.set(true);
}

/** Where a pointer is on the wheel: degrees clockwise from the top. */
export interface PointerPlace {
  readonly pointerId: number;
  readonly angle: number;
}

const between = (from: number, to: number): number => modulo(to - from + FULL / 2, FULL) - FULL / 2;

export function pointerDown(turning: Turning, { pointerId, angle }: PointerPlace, zone: Zone): void {
  if (turning.drag !== undefined) return;
  stop(turning);
  turning.drag = { pointerId, zone, startAngle: angle, angle, time: performance.now(), turned: 0, farthest: 0, speed: 0 };
}

export function pointerMove(turning: Turning, { pointerId, angle }: PointerPlace): void {
  const { drag } = turning;
  if (drag?.pointerId !== pointerId) return;
  const [moved, now] = [between(drag.angle, angle), performance.now()];
  const wasTap = drag.farthest < TAP_DEGREES;
  drag.speed = moved / Math.max(1, now - drag.time);
  drag.angle = angle;
  drag.time = now;
  drag.turned += moved;
  drag.farthest = Math.max(drag.farthest, Math.abs(drag.turned));
  if (drag.farthest < TAP_DEGREES || drag.zone === "hub") return;
  const degrees = wasTap ? drag.turned : moved;
  turning.isMoving.setNeq(true);
  if (drag.zone === "ring") turning.ring.update((ring) => ring + degrees / ringStep(turning));
  else turning.star.update((star) => star - degrees / starStep(turning));
}

/** `onHub`: the middle was tapped, with the wheel at rest. */
export function pointerUp(turning: Turning, pointerId: number, onHub: () => void): void {
  const { drag } = turning;
  if (drag?.pointerId !== pointerId) return;
  turning.drag = undefined;
  const [ring, star] = [turning.ring.get(), turning.star.get()];
  if (drag.farthest < TAP_DEGREES) {
    if (drag.zone === "ring") turnTo(turning, { ring: Math.round(ring - drag.startAngle / ringStep(turning)) });
    else if (drag.zone === "star") turnTo(turning, { star: Math.round(star + drag.startAngle / starStep(turning)) });
    else if (Number.isInteger(ring) && Number.isInteger(star)) onHub();
    // A tap that stopped a spin halfway.
    else animate(turning, Math.round(ring), Math.round(star), SNAP_MS);
    return;
  }
  const isFlick = drag.zone === "ring" && Math.abs(drag.speed) > FLICK_SPEED;
  const carried = isFlick ? (drag.speed * FLICK_CARRY_MS) / ringStep(turning) : 0;
  animate(turning, Math.round(ring + carried), Math.round(star), Math.abs(carried) > 1 ? FLICK_MS : SNAP_MS);
}
