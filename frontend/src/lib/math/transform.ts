// The stored transform of a sticker or a trace (frontend/apps/crates/utils/src/math/transform_ext.rs and
// transform_signals.rs).
//
// The translation is stored as a fraction of the stage, so every pixel value takes the ResizeInfo. The functions
// are pure and never change their argument; the *_signal variants of the old code are a memo over resizeInfo().
// Consumers: the stickers, the traces, the transform handles, box outlines. Cases: math.test.ts.
import type { Transform, Vec4 } from "../../contract/index";
import { getPosDenormalized, type Pair, type ResizeInfo } from "../stage";
import { cos, sin } from "./libm";
import { matrixFromTrsOrigin, matrixString, type Matrix4 } from "./mat4";

/** How far a duplicate is moved from its source, as a fraction of the stage. */
export const DUPLICATE_NUDGE = 0.01;

export function transformToMat4(t: Transform): Matrix4 {
  return matrixFromTrsOrigin(t.translation, t.rotation, t.scale, t.origin);
}

export function getTranslation2d(t: Transform): Pair {
  return [t.translation[0], t.translation[1]];
}

export function setTranslation2d(t: Transform, x: number, y: number): Transform {
  return { ...t, translation: [x, y, t.translation[2]] };
}

/** add_translation_2d and map_offset. */
export function addTranslation2d(t: Transform, x: number, y: number): Transform {
  return setTranslation2d(t, t.translation[0] + x, t.translation[1] + y);
}

export function getScale2d(t: Transform): Pair {
  return [t.scale[0], t.scale[1]];
}

export function setScale2d(t: Transform, x: number, y: number): Transform {
  return { ...t, scale: [x, y, t.scale[2]] };
}

/** set_scale_x. */
export function setScaleX(t: Transform, x: number): Transform {
  return setScale2d(t, x, t.scale[1]);
}

/** set_scale_y. */
export function setScaleY(t: Transform, y: number): Transform {
  return setScale2d(t, t.scale[0], y);
}

/** rotate_z, in radians. */
export function rotateZ(t: Transform, radians: number): Transform {
  const [ax, ay, az, aw] = t.rotation;
  const bz = sin(radians * 0.5);
  const bw = cos(radians * 0.5);
  return { ...t, rotation: [ax * bw + ay * bz, ay * bw - ax * bz, az * bw + aw * bz, aw * bw - az * bz] };
}

export function setScaleIdentity(t: Transform): Transform {
  return { ...t, scale: [1, 1, 1] };
}

export function setTranslationIdentity(t: Transform): Transform {
  return { ...t, translation: [0, 0, 0] };
}

/** denormalize: the translation in px of the current stage. */
export function denormalizeTransform(t: Transform, info: ResizeInfo): Transform {
  return setTranslation2d(t, ...getDenormalizedTranslation2d(t, info));
}

export function getDenormalizedTranslation2d(t: Transform, info: ResizeInfo): Pair {
  return getPosDenormalized(info, t.translation[0], t.translation[1]);
}

export function denormalizeMatrixString(t: Transform, info: ResizeInfo): string {
  return matrixString(transformToMat4(denormalizeTransform(t, info)));
}

const rotationOnly = (t: Transform): Transform => setTranslationIdentity(setScaleIdentity(t));

export function rotationMatrixString(t: Transform): string {
  return matrixString(transformToMat4(rotationOnly(t)));
}

/** The cosine and the sine of the turn around z, clockwise on the screen. */
export function getTurn2d({ rotation: [, , z, w] }: Transform): Pair {
  const length = z * z + w * w;
  return length === 0 ? [1, 0] : [(w * w - z * z) / length, (2 * w * z) / length];
}

/** quat::invert. */
function invert([x, y, z, w]: Vec4): Vec4 {
  const dot = x * x + y * y + z * z + w * w;
  const inverse = dot === 0 ? 0 : 1 / dot;
  return [-x * inverse, -y * inverse, -z * inverse, w * inverse];
}

export function invertRotationMatrixString(t: Transform): string {
  return matrixString(transformToMat4({ ...rotationOnly(t), rotation: invert(t.rotation) }));
}

/** nudge_for_duplicate: right and up by DUPLICATE_NUDGE. */
export function nudgeForDuplicate(t: Transform): Transform {
  return addTranslation2d(t, DUPLICATE_NUDGE, -DUPLICATE_NUDGE);
}
