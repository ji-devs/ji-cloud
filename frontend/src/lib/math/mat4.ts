// 4x4 matrices, column by column (frontend/apps/crates/utils/src/math/mat4.rs).
//
// Owns: the matrix of a transform and its CSS text. A matrix is a value here: the functions return a new one.
// Consumers: math/transform.ts, the stickers, the traces, the legacy player. Cases: math.test.ts.
import { rustNumberDisplay, type Vec3, type Vec4 } from "../../contract/index";
import { getPosDenormalized, type ResizeInfo } from "../stage";

export type Matrix4 = readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
];

export const MATRIX_IDENTITY: Matrix4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** as_matrix_string: the CSS matrix3d(). */
export function matrixString(m: Matrix4): string {
  return `matrix3d(${m.map(rustNumberDisplay).join(", ")})`;
}

function withTranslation(m: Matrix4, x: number, y: number, z: number): Matrix4 {
  return [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], x, y, z, m[15]];
}

/** denormalize: the stored translation is a fraction of the stage. */
export function denormalizeMatrix(m: Matrix4, info: ResizeInfo): Matrix4 {
  const [x, y] = getPosDenormalized(info, m[12], m[13]);
  return withTranslation(m, x, y, m[14]);
}

export function getTranslation(m: Matrix4): Vec3 {
  return [m[12], m[13], m[14]];
}

/** translate: replaces the translation. */
export function translate(m: Matrix4, [x, y, z]: Vec3): Matrix4 {
  return withTranslation(m, x, y, z);
}

export function addTranslation(m: Matrix4, [x, y, z]: Vec3): Matrix4 {
  return withTranslation(m, m[12] + x, m[13] + y, m[14] + z);
}

/** new_from_trs_origin. */
export function matrixFromTrsOrigin(translation: Vec3, rotation: Vec4, scale: Vec3, origin: Vec3): Matrix4 {
  const [x, y, z, w] = rotation;
  const [x2, y2, z2] = [x + x, y + y, z + z];
  const [xx, xy, xz] = [x * x2, x * y2, x * z2];
  const [yy, yz, zz] = [y * y2, y * z2, z * z2];
  const [wx, wy, wz] = [w * x2, w * y2, w * z2];
  const [sx, sy, sz] = scale;
  const [ox, oy, oz] = origin;
  const m0 = (1 - (yy + zz)) * sx;
  const m1 = (xy + wz) * sx;
  const m2 = (xz - wy) * sx;
  const m4 = (xy - wz) * sy;
  const m5 = (1 - (xx + zz)) * sy;
  const m6 = (yz + wx) * sy;
  const m8 = (xz + wy) * sz;
  const m9 = (yz - wx) * sz;
  const m10 = (1 - (xx + yy)) * sz;
  return [
    m0, m1, m2, 0,
    m4, m5, m6, 0,
    m8, m9, m10, 0,
    translation[0] + ox - (m0 * ox + m4 * oy + m8 * oz),
    translation[1] + oy - (m1 * ox + m5 * oy + m9 * oz),
    translation[2] + oz - (m2 * ox + m6 * oy + m10 * oz),
    1,
  ];
}
