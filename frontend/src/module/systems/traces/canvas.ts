// Traces drawn on a 2D canvas (components/src/traces/canvas.rs).
//
// Owns: the canvas form of a trace and of its transform. Pure: only utils.ts and lib, because the Legacy player shares
// this file. Consumers: systems/collision, the Legacy player's puzzle. Cases: canvas.test.ts.
import type { Trace, TraceShape, Transform } from "../../../contract/index";
import type { Bounds } from "../../../lib/math/bounds";
import type { Matrix4 } from "../../../lib/math/mat4";
import { getDenormalizedTranslation2d, getScale2d } from "../../../lib/math/transform";
import { planeAngle } from "../../../lib/math/vec2";
import { getPosDenormalized, getSizeDenormalized, type Pair, type ResizeInfo } from "../../../lib/stage";
import { addEllipse, commandsPathPx, shapePath2d, traceBounds, type TracePathCommand } from "./utils";

/** Fills the trace with a colour. A trace with no box has nothing to fill. */
export function drawTrace(ctx: CanvasRenderingContext2D, info: ResizeInfo, trace: Trace, color: string): void {
  const bounds = traceBounds(trace, false);
  if (bounds === null) return;
  ctx.save();
  applyTransform(ctx, info, trace.transform, bounds);
  ctx.fillStyle = color;
  ctx.beginPath();
  if (!drawSingleShape(ctx, info, trace.shape)) ctx.fill();
  ctx.restore();
}

/** apply_transform_mat4: the canvas takes six numbers, in another order than CSS. */
export function applyTransformMat4(ctx: CanvasRenderingContext2D, mat: Matrix4): void {
  ctx.transform(mat[0], Math.atan(mat[1]), Math.atan(mat[4]), mat[5], mat[12], mat[13]);
}

/** apply_transform: moves, then turns and scales around the middle of the box. */
export function applyTransform(ctx: CanvasRenderingContext2D, info: ResizeInfo, transform: Transform, bounds: Bounds): void {
  const [width, height] = getSizeDenormalized(info, bounds.width, bounds.height);
  ctx.translate(...getDenormalizedTranslation2d(transform, info));
  ctx.translate(width / 2, height / 2);
  ctx.rotate(planeAngle(transform.rotation));
  ctx.scale(...getScale2d(transform));
  ctx.translate(-(width / 2), -(height / 2));
}

export function clipSingleShape(ctx: CanvasRenderingContext2D, info: ResizeInfo, shape: TraceShape): void {
  ctx.clip(shapePath2d(shape, info));
}

/** draw_single_shape: returns whether it filled already, which only path commands do. */
export function drawSingleShape(ctx: CanvasRenderingContext2D, info: ResizeInfo, shape: TraceShape): boolean {
  if ("PathCommands" in shape) {
    drawPathCommands(ctx, info, shape.PathCommands);
    return true;
  }
  if ("Path" in shape) drawPath(ctx, info, shape.Path);
  else if ("Rect" in shape) drawRect(ctx, info, ...shape.Rect);
  else drawEllipse(ctx, info, ...shape.Ellipse);
  return false;
}

/** Filled at once: they add nothing to the current path. */
export function drawPathCommands(ctx: CanvasRenderingContext2D, info: ResizeInfo, commands: readonly TracePathCommand[]): void {
  ctx.fill(new Path2D(commandsPathPx(commands, info)));
}

export function drawPath(ctx: CanvasRenderingContext2D, info: ResizeInfo, points: readonly Readonly<Pair>[]): void {
  // The first lineTo of a path only moves there.
  for (const [x, y] of points) ctx.lineTo(...getPosDenormalized(info, x, y));
}

export function drawRect(ctx: CanvasRenderingContext2D, info: ResizeInfo, width: number, height: number): void {
  ctx.rect(0, 0, ...getSizeDenormalized(info, width, height));
}

export function drawEllipse(ctx: CanvasRenderingContext2D, info: ResizeInfo, radiusX: number, radiusY: number): void {
  addEllipse(ctx, ...getPosDenormalized(info, radiusX, radiusY));
}
