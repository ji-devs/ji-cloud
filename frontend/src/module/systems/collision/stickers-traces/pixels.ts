// Which trace a dropped sticker covers most, counted in pixels (components/src/collision/stickers_traces/pixels.rs).
//
// The traces are filled on an off-screen canvas of the stage's size, each in the colour that is its index. The sticker's
// turned box then keeps only what it covers, and the colour with the most pixels left wins. So the sticker counts with
// its box, not its picture, and the pointer does not count.
// Owns: getHitIndex. Consumers: the Drag & Drop editor and player.
// Cases: pixels.test.ts.
//
// Legacy behavior: pixels.rs:126-243 (PB-Q-drag-drop-05): one covered pixel is enough for a hit.
// Legacy behavior: pixels.rs:141-148 (PB-Q-drag-drop-06): transparent margins of an image count.
// Legacy behavior: pixels.rs:96-124,197-216 (PB-Q-drag-drop-07): the canvas has the stage's px, so a small stage counts
// coarser, and a blended edge pixel can stand for an index that no trace has.
import type { GroupsDesignSticker, Trace, Transform } from "../../../../contract/index";
import { panic, rethrowIfCrash, unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { bottom, drawOobb, left, oobbToAabb, oobbTransformPx } from "../../../../lib/math/bounds";
import { stickerTransform } from "../../../../lib/module-body/design";
import { getResizeInfo, type Pair, type ResizeInfo } from "../../../../lib/stage";
import { drawTrace } from "../../traces/canvas";

/** "auto" is the bounding box for every kind of sticker. "media" exists for none and crashes. */
export type StickerBoundsKind = "media" | "boundingBox" | "auto";

export interface StickerHitSource {
  readonly sticker: GroupsDesignSticker;
  /** In design px. */
  readonly size: Readonly<Pair>;
  readonly boundsKind: StickerBoundsKind;
  /** Used instead of the sticker's own transform. */
  readonly transformOverride?: Transform | undefined;
}

function createStageCanvas(info: ResizeInfo): { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.trunc(info.width);
  canvas.height = Math.trunc(info.height);
  return { canvas, ctx: unwrapJi(canvas.getContext("2d")) };
}

/** The fill colour that stands for a trace. */
export function indexToColor(index: number): string {
  return `#${(index & 0xffffff).toString(16).padStart(6, "0")}`;
}

/**
 * The index with the most pixels in RGBA data. Of two equal counts the one met first, column by column, wins; the
 * order was random (pixels.rs:219-243).
 */
export function mostFrequentIndex(data: ArrayLike<number>, width: number, height: number): number | undefined {
  const hits = new Map<number, number>();
  const at = (offset: number): number => data[offset] ?? 0;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const offset = (y * width + x) * 4;
      if (at(offset + 3) === 0) continue;
      const index = (at(offset) << 16) | (at(offset + 1) << 8) | at(offset + 2);
      hits.set(index, (hits.get(index) ?? 0) + 1);
    }
  }
  let best: number | undefined;
  let bestHits = 0;
  for (const [index, count] of hits) {
    if (count > bestHits) [best, bestHits] = [index, count];
  }
  return best;
}

function readPixels(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): Uint8ClampedArray {
  try {
    return ctx.getImageData(x, y, width, height).data;
  } catch (error) {
    // An empty box: getImageData refuses a side of 0 (pixels.rs:189-192).
    rethrowIfCrash(error);
    return unwrapOkJi<Uint8ClampedArray, unknown>({ ok: false, error });
  }
}

/** get_hit_index: the index of the trace the sticker covers most, undefined when it covers none. */
export function getHitIndex(source: StickerHitSource, traces: readonly Trace[]): number | undefined {
  const info = getResizeInfo();
  const { ctx } = createStageCanvas(info);

  traces.forEach((trace, index) => {
    drawTrace(ctx, info, trace);
    ctx.fillStyle = indexToColor(index);
    ctx.fill();
  });

  const transform = source.transformOverride ?? stickerTransform(source.sticker);
  const oobb = oobbTransformPx(true, transform, [...source.size], info);
  const aabb = oobbToAabb(oobb);

  ctx.save();
  if (source.boundsKind === "media") {
    panic("Text" in source.sticker ? "can't get bounds for text media!" : "sticker.draw_to_canvas() doesn't exist yet!");
  }
  drawOobb(oobb, ctx);
  // Keeps only what is there already and inside the box.
  ctx.globalCompositeOperation = "destination-in";
  ctx.fill();
  ctx.restore();

  // bottom() is the upper edge here: the box's y points up (PB-Q-shared-board-519).
  const data = readPixels(ctx, left(aabb), bottom(aabb), aabb.width, aabb.height);
  return mostFrequentIndex(data, Math.trunc(aabb.width), Math.trunc(aabb.height));
}

/** debug_render_hit_trace: leaves a canvas with the trace in red on the page (PB-Q-drag-drop-24). Debug builds only. */
export function debugRenderHitTrace(index: number, traces: readonly Trace[]): void {
  const info = getResizeInfo();
  const { canvas, ctx } = createStageCanvas(info);
  const trace = traces[index];
  if (trace !== undefined) {
    drawTrace(ctx, info, trace);
    ctx.fillStyle = "red";
    ctx.fill();
  }
  canvas.style.setProperty("position", "fixed");
  canvas.style.setProperty("pointer-events", "none");
  canvas.style.setProperty("left", `${info.x + info.contentX}px`);
  canvas.style.setProperty("top", `${info.y + info.contentY}px`);
  document.body.appendChild(canvas);
}
