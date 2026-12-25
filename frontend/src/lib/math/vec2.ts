// 2D vectors and quaternion angles (frontend/apps/crates/utils/src/math/vec2.rs and quat.rs).
//
// Owns: the functions the transform handles, the trace canvas and the bounds use. Cases: math.test.ts.
import type { Vec4 } from "../../contract/index";
import type { Pair } from "../stage";
import { acos, cos, hypot, sin } from "./libm";

const EPSILON = 0.000001;

/** angle: between the two vectors, 0 to pi; NaN when one has no length. */
export function angle([x1, y1]: Pair, [x2, y2]: Pair): number {
  const magnitude = Math.sqrt(x1 * x1 + y1 * y1) * Math.sqrt(x2 * x2 + y2 * y2);
  if (magnitude === 0) return NaN;
  const cosine = (x1 * x2 + y1 * y2) / magnitude;
  // f64::max takes the number when the other side is NaN, so a NaN cosine counts as -1.
  return acos(cosine > -1 ? Math.min(cosine, 1) : -1);
}

export function distance([x1, y1]: Pair, [x2, y2]: Pair): number {
  return hypot(x2 - x1, y2 - y1);
}

/** cross_value: the z of the cross product. */
export function crossValue([x1, y1]: Pair, [x2, y2]: Pair): number {
  return x1 * y2 - y1 * x2;
}

export function len([x, y]: Pair): number {
  return hypot(x, y);
}

/** project: the length of v1 along v2. */
export function project(v1: Pair, v2: Pair): number {
  return (v1[0] * v2[0] + v1[1] * v2[1]) / len(v2);
}

export function rotate([x, y]: Pair, radians: number): Pair {
  const s = sin(radians);
  const c = cos(radians);
  // + 0 for the origin of rotate_at_origin: it turns -0 into 0.
  return [x * c - y * s + 0, x * s + y * c + 0];
}

/** quat::get_axis_angle. */
export function getAxisAngle(q: Vec4): { axis: [number, number, number]; radians: number } {
  const radians = acos(q[3]) * 2;
  const s = sin(radians / 2);
  return { axis: s > EPSILON ? [q[0] / s, q[1] / s, q[2] / s] : [1, 0, 0], radians };
}

/** vec2::rotate_by_quat. */
// Legacy behavior: only the angle is used, never the axis, so a counter-clockwise rotation turns clockwise
// (frontend/apps/crates/utils/src/math/vec2.rs:71-75, PB-Q-shared-board-501).
export function rotateByQuat(v: Pair, q: Vec4): Pair {
  return rotate(v, getAxisAngle(q).radians);
}
