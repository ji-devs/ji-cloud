// Places on the picture of an activity (frontend/apps/crates/entry/kids/src/kidzone/studio/scene.rs:18-78).
// Positions are parts of its width and height, from the top left, as the players have them.
//
// Consumers: the scene and the editors with one. Cases: geometry.test.ts.
import type { Background, Backgrounds, Image, Trace, TraceKind } from "../../../../contract/index";
import { identityTransform } from "../../../../lib/module-body/body";

export type Point = readonly [x: number, y: number];

/** Where something may be. */
export interface Limits {
  readonly min: Point;
  readonly max: Point;
}

const clamp = (value: number, min: number, max: number): number => (value < min ? min : value > max ? max : value);

export function hold({ min, max }: Limits, [x, y]: Point): Point {
  return [clamp(x, min[0], max[0]), clamp(y, min[1], max[1])];
}

/** Half the width and height of a round area. The picture is 16 by 9, so this is a circle. */
const RADIUS: Point = [0.06, (0.06 * 16) / 9];

/** Keeps a round area inside the picture */
export const AREA_LIMITS: Limits = { min: RADIUS, max: [1 - RADIUS[0], 1 - RADIUS[1]] };

/** The first place of a row along the picture, from `first` in steps of `step`, that nothing lies on yet. */
export function freePoint(taken: readonly Point[], first: Point, step: number): Point {
  let point = first;
  while (taken.some(([x, y]) => Math.abs(x - point[0]) < step / 2 && Math.abs(y - point[1]) < step / 2)) point = [point[0] + step, point[1]];
  return point;
}

/** A round area to tap or to drop something on. */
export function area([x, y]: Point, kind: TraceKind): Trace {
  return {
    transform: { ...identityTransform(), translation: [x - RADIUS[0], y - RADIUS[1], 0] },
    shape: { Ellipse: [RADIUS[0], RADIUS[1]] },
    kind,
    audio: null,
    text: null,
  };
}

/** The middle of an area that this studio made. */
export function middle(trace: Trace): Point {
  const [x, y] = trace.transform.translation;
  return hold(AREA_LIMITS, [x + RADIUS[0], y + RADIUS[1]]);
}

/** The picture behind an activity. */
export function readPicture(backgrounds: Backgrounds): Image | null {
  const layer = backgrounds.layer_1;
  return layer !== null && "Image" in layer ? layer.Image : null;
}

export function pictureLayer(picture: Image | null): Background | null {
  return picture === null ? null : { Image: picture };
}
