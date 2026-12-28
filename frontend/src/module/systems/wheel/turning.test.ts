import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTurning, pointerDown, pointerMove, pointerUp, ringIndex, spinTo, starIndex, stop, turnBy, turnTo, type Turning, type Zone } from "./turning";

const RING = 27;
const STAR = 6;
let lessMotion = false;
let onSettled: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.useFakeTimers();
  lessMotion = false;
  onSettled = vi.fn<() => void>();
  vi.stubGlobal("matchMedia", () => ({ matches: lessMotion }));
  let last = 0;
  const frames = new Map<number, ReturnType<typeof setTimeout>>();
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
    frames.set(++last, setTimeout(run, 16));
    return last;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => clearTimeout(frames.get(id)));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const create = (): Turning => createTurning({ ringSize: RING, starSize: STAR, onSettled });
const places = (turning: Turning): [number, number] => [ringIndex(turning), starIndex(turning)];
const rest = (): void => void vi.advanceTimersByTime(5_000);

function drag(turning: Turning, zone: Zone, angles: readonly number[], onHub = (): void => undefined): void {
  const [first = 0, ...others] = angles;
  pointerDown(turning, { pointerId: 1, angle: first }, zone);
  for (const angle of others) {
    // Too slow for a flick.
    vi.advanceTimersByTime(1_000);
    pointerMove(turning, { pointerId: 1, angle });
  }
  pointerUp(turning, 1, onHub);
}

describe("turning the wheel", () => {
  it("goes the shorter way, over the end of the ring too, and settles once", () => {
    const turning = create();
    turnBy(turning, "ring", -1);
    expect(turning.isMoving.get()).toBe(true);
    rest();
    expect([turning.ring.get(), ...places(turning), turning.isMoving.get()]).toEqual([-1, 26, 0, false]);
    turnTo(turning, { star: 5 });
    rest();
    expect([turning.star.get(), ...places(turning)]).toEqual([-1, 26, 5]);
    expect(onSettled).toHaveBeenCalledTimes(2);
  });

  it("spins more than a full turn, the way Hebrew is read", () => {
    const turning = create();
    spinTo(turning, 3, 2);
    expect(turning.isSpinning.get()).toBe(true);
    rest();
    expect(places(turning)).toEqual([3, 2]);
    expect(turning.ring.get()).toBeLessThan(-RING);
    expect([turning.isSpinning.get(), onSettled.mock.calls.length]).toEqual([false, 1]);
  });

  it("jumps for someone who wants less motion", () => {
    lessMotion = true;
    const turning = create();
    spinTo(turning, 3, 2);
    expect([...places(turning), turning.isSpinning.get(), onSettled.mock.calls.length]).toEqual([3, 2, false, 1]);
  });

  it("brings a tapped part to the top", () => {
    const turning = create();
    // The parts lie counterclockwise from the top: the second letter is one step to the left.
    drag(turning, "ring", [-360 / RING]);
    rest();
    drag(turning, "star", [120]);
    rest();
    expect(places(turning)).toEqual([1, 2]);
  });

  it("follows a drag past half a turn, and rests on the nearest part", () => {
    const turning = create();
    drag(turning, "ring", [0, 90, 170, -100, 2]);
    rest();
    expect(turning.ring.get()).toBe(RING);
    drag(turning, "star", [0, 40, 64]);
    rest();
    expect(places(turning)).toEqual([0, 5]);
  });

  it("goes on turning after a flick", () => {
    const turning = create();
    pointerDown(turning, { pointerId: 1, angle: 0 }, "ring");
    vi.advanceTimersByTime(20);
    pointerMove(turning, { pointerId: 1, angle: 20 });
    pointerUp(turning, 1, () => undefined);
    rest();
    expect(turning.ring.get()).toBeGreaterThan(10);
  });

  it("answers a tap in the middle, but one that stops a spin only lets it rest", () => {
    const turning = create();
    const onHub = vi.fn();
    drag(turning, "hub", [0], onHub);
    expect(onHub).toHaveBeenCalledTimes(1);
    spinTo(turning, 9, 1);
    vi.advanceTimersByTime(300);
    drag(turning, "hub", [0], onHub);
    rest();
    expect(onHub).toHaveBeenCalledTimes(1);
    expect([Number.isInteger(turning.ring.get()), turning.isSpinning.get(), onSettled.mock.calls.length]).toEqual([true, false, 1]);
  });

  it("follows one finger only, and settles nothing once stopped", () => {
    const turning = create();
    pointerDown(turning, { pointerId: 1, angle: 0 }, "ring");
    pointerDown(turning, { pointerId: 2, angle: 90 }, "ring");
    pointerMove(turning, { pointerId: 2, angle: 180 });
    pointerUp(turning, 2, () => undefined);
    expect(turning.ring.get()).toBe(0);
    pointerUp(turning, 1, () => undefined);
    stop(turning);
    rest();
    expect(onSettled).not.toHaveBeenCalled();
  });
});
