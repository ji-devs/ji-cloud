// Boxes on the stage and in the viewport (frontend/apps/crates/utils/src/math/bounds.rs).
//
// Owns: Bounds (axis-aligned) and Oobb (four rotated corners). A value never changes: the functions return a new
// one. `invertY` true means y grows downwards from the top edge, as in the DOM.
// Consumers: tooltips, box outlines, the stickers, the traces, matching's drag, the legacy player.
// Cases: math.test.ts.
import { rustNumberDisplay, type Transform } from "../../contract/index";
import { isDebugLog, REMOTE_TARGET } from "../env";
import {
  fullSize,
  getFixedPosPx,
  getPosDenormalized,
  getPosNormalized,
  getSizeDenormalized,
  type Pair,
  type ResizeInfo,
} from "../stage";
import { denormalizeTransform, getScale2d, getTranslation2d } from "./transform";
import { rotateByQuat } from "./vec2";

export interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly invertY: boolean;
}

export interface Oobb {
  readonly tl: Pair;
  readonly tr: Pair;
  readonly bl: Pair;
  readonly br: Pair;
  readonly invertY: boolean;
}

// ---------- centering ----------

/** center_rem: where a box of `size` starts when it is centred on the stage, in rem; null before it has a size. */
export function centerRem(size: Pair | null, info: ResizeInfo): Pair | null {
  if (size === null) return null;
  const [width, height] = fullSize(info);
  return [(width - size[0]) / 2, (height - size[1]) / 2];
}

/** size_width_center_rem_signal: the CSS left. */
export function sizeWidthCenterRem(size: Pair | null, info: ResizeInfo): string {
  const center = centerRem(size, info);
  return center === null ? "0" : `${rustNumberDisplay(center[0])}rem`;
}

/** size_height_center_rem_signal: the CSS top. */
export function sizeHeightCenterRem(size: Pair | null, info: ResizeInfo): string {
  const center = centerRem(size, info);
  return center === null ? "0" : `${rustNumberDisplay(center[1])}rem`;
}

// ---------- the box of a transform ----------

/** aabb_no_rotation_transform_px: the scaled box before its rotation. `size` is in design px. */
// Legacy behavior: y is the top edge of the screen although invertY is false, and oobbToAabb makes up for it
// (frontend/apps/crates/utils/src/math/bounds.rs:112-163, PB-Q-shared-board-519).
export function aabbNoRotationTransformPx(coordsInCenter: boolean, transform: Transform, size: Pair | null, info: ResizeInfo): Bounds {
  if (size === null) return { x: 0, y: 0, width: 0, height: 0, invertY: false };
  let [x, y] = getTranslation2d(denormalizeTransform(transform, info));
  const [scaleX, scaleY] = getScale2d(transform);
  const nativeWidth = size[0] * info.scale;
  const nativeHeight = size[1] * info.scale;
  const width = nativeWidth * scaleX;
  const height = nativeHeight * scaleY;
  x -= (width - nativeWidth) / 2;
  y -= (height - nativeHeight) / 2;
  if (coordsInCenter) {
    x += (info.width - nativeWidth) / 2;
    y += (info.height - nativeHeight) / 2;
  }
  return { x, y, width, height, invertY: false };
}

/** oobb_transform_px and oobb_bounds_px: the four corners after the rotation around the middle. */
export function oobbTransformPx(coordsInCenter: boolean, transform: Transform, size: Pair | null, info: ResizeInfo): Oobb {
  const { x, y, width, height } = aabbNoRotationTransformPx(coordsInCenter, transform, size, info);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const corner = (px: number, py: number): Pair => {
    const [rx, ry] = rotateByQuat([px - centerX, py - centerY], transform.rotation);
    return [rx + centerX, ry + centerY];
  };
  return {
    tl: corner(x, y),
    tr: corner(x + width, y),
    bl: corner(x, y + height),
    br: corner(x + width, y + height),
    invertY: false,
  };
}

/** OobbF64::to_aabb. */
export function oobbToAabb({ tl, tr, bl, br, invertY }: Oobb): Bounds {
  const xs = [tl[0], tr[0], bl[0], br[0]];
  const ys = [tl[1], tr[1], bl[1], br[1]];
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: minX, y: invertY ? minY : maxY, width: maxX - minX, height: maxY - minY, invertY };
}

/** aabb_transform_px and aabb_bounds_px. */
export function aabbTransformPx(coordsInCenter: boolean, transform: Transform, size: Pair | null, info: ResizeInfo): Bounds {
  return oobbToAabb(oobbTransformPx(coordsInCenter, transform, size, info));
}

// ---------- Bounds ----------

/** From<DomRect> and From<Element>. */
export function boundsFromRect({ x, y, width, height }: DOMRect): Bounds {
  return { x, y, width, height, invertY: true };
}

/** new_from_dom_normalized: a viewport rectangle as fractions of the stage. */
export function boundsFromDomNormalized(rect: DOMRect, info: ResizeInfo): Bounds {
  const [x, y] = getPosNormalized(info, rect.x, rect.y);
  return { x, y, width: rect.width / info.width, height: rect.height / info.height, invertY: true };
}

export function setInvertY(b: Bounds, invertY: boolean): Bounds {
  if (b.invertY === invertY) return b;
  return { ...b, y: invertY ? b.y - b.height : b.y + b.height, invertY };
}

export const top = (b: Bounds): number => b.y;
export const bottom = (b: Bounds): number => (b.invertY ? b.y + b.height : b.y - b.height);
export const left = (b: Bounds): number => b.x;
export const right = (b: Bounds): number => b.x + b.width;

export function middle(b: Bounds): Pair {
  return [b.x + b.width / 2, b.invertY ? b.y + b.height / 2 : b.y - b.height / 2];
}

const within = (value: number, from: number, to: number): boolean => value >= from && value <= to;

const withinY = (b: Bounds, y: number): boolean => (b.invertY ? within(y, top(b), bottom(b)) : within(y, bottom(b), top(b)));

export function containsPoint(b: Bounds, x: number, y: number): boolean {
  return within(x, left(b), right(b)) && withinY(b, y);
}

/** contains_corner. Boxes of different y directions never meet; that is only logged. */
function containsCorner(b: Bounds, other: Bounds): boolean {
  if (b.invertY !== other.invertY) {
    if (isDebugLog(REMOTE_TARGET)) console.warn("TODO - handle a case of different coordinate spaces!");
    return false;
  }
  const horizontal = within(left(other), left(b), right(b)) || within(right(other), left(b), right(b));
  const vertical = withinY(b, top(other)) || withinY(b, bottom(other));
  return horizontal && vertical;
}

/** intersects: one box holds a corner of the other. Two boxes that cross like a plus do not. */
export function intersects(b: Bounds, other: Bounds): boolean {
  return containsCorner(b, other) || containsCorner(other, b);
}

export function denormalizeBounds(b: Bounds, info: ResizeInfo): Bounds {
  const [x, y] = getPosDenormalized(info, b.x, b.y);
  const [width, height] = getSizeDenormalized(info, b.width, b.height);
  return { x, y, width, height, invertY: b.invertY };
}

/** denormalize_fixed_signal: denormalized, and moved from the stage to the viewport. */
export function denormalizeBoundsFixed(b: Bounds, info: ResizeInfo): Bounds {
  const px = denormalizeBounds(b, info);
  const [x, y] = getFixedPosPx(info, px.x, px.y);
  return { ...px, x, y };
}

// ---------- canvas ----------

function drawPath(ctx: CanvasRenderingContext2D, [first, ...rest]: readonly [Pair, ...Pair[]]): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...first);
  for (const point of rest) ctx.lineTo(...point);
  ctx.closePath();
  ctx.restore();
}

/** OobbF64::draw_to_canvas. */
export function drawOobb({ tl, tr, br, bl }: Oobb, ctx: CanvasRenderingContext2D): void {
  drawPath(ctx, [tl, tr, br, bl]);
}
