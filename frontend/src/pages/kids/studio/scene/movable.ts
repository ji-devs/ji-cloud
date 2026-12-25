// Moving something on the scene with a finger, the mouse or the arrow keys
// (frontend/apps/crates/entry/kids/src/kidzone/studio/scene.rs:140-198).
//
// Consumers: the spots of places and the things to drag. Cases: places.test.tsx, drag.test.tsx.
import type { Mutable } from "../../../../lib/mutable";
import { rethrowIfCrash } from "../../../../lib/crash";
import { onCapture } from "../../../../lib/listen";
import { change, type Studio } from "../state";
import { hold, type Limits, type Point } from "./geometry";

/** How far an arrow key moves something (scene.rs:21) */
const STEP = 0.02;

const ARROWS: ReadonlyMap<string, Point> = new Map<string, Point>([
  ["ArrowLeft", [-STEP, 0]],
  ["ArrowRight", [STEP, 0]],
  ["ArrowUp", [0, -STEP]],
  ["ArrowDown", [0, STEP]],
]);

/** Where on an element a point of the window is. Pointer events are read in whole pixels (web-sys client_x is an i32). */
export function placeOn(element: Element, event: { readonly clientX: number; readonly clientY: number }): Point {
  const rect = element.getBoundingClientRect();
  return [
    (Math.trunc(event.clientX) - rect.left) / Math.max(rect.width, 1),
    (Math.trunc(event.clientY) - rect.top) / Math.max(rect.height, 1),
  ];
}

function capturePointer(element: Element, pointerId: number): void {
  try {
    element.setPointerCapture(pointerId);
  } catch (error) {
    // The pointer is already up.
    rethrowIfCrash(error);
  }
}

/** The listeners of a movable thing, for its ref. */
export function movable(studio: Studio, at: Mutable<Point>, limits: Limits): (thing: Element) => void {
  // From where it's held to its middle
  let held: Point | undefined;
  const release = (): void => {
    held = undefined;
  };
  return (thing) => {
    const sceneOf = (): Element | null => thing.closest('[data-slot="scene"]');
    const listeners = [
      onCapture("pointerdown", (event) => {
        const scene = sceneOf();
        if (scene === null) return;
        const [x, y] = placeOn(scene, event);
        const now = at.get();
        held = [now[0] - x, now[1] - y];
        capturePointer(thing, event.pointerId);
      }),
      onCapture("pointermove", (event) => {
        const scene = sceneOf();
        if (held === undefined || scene === null) return;
        const [x, y] = placeOn(scene, event);
        const to = hold(limits, [x + held[0], y + held[1]]);
        const now = at.get();
        if (now[0] === to[0] && now[1] === to[1]) return;
        at.set(to);
        change(studio);
      }),
      onCapture("pointerup", release),
      onCapture("pointercancel", release),
      onCapture(
        "keydown",
        (event) => {
          const by = ARROWS.get(event.key);
          if (by === undefined) return;
          // The page would scroll
          event.preventDefault();
          const now = at.get();
          at.set(hold(limits, [now[0] + by[0], now[1] + by[1]]));
          change(studio);
        },
        { passive: false },
      ),
    ];
    for (const listen of listeners) listen(thing);
  };
}

/** left and top of a movable thing. A tracked read. */
export function positionStyle(at: Mutable<Point>): { readonly left: string; readonly top: string } {
  const [x, y] = at.signal();
  return { left: `${x * 100}%`, top: `${y * 100}%` };
}
