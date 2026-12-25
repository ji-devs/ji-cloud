// The pieces of the Puzzle: their drawing, the drag, the preview and the end.
//
// Owns: entry/module/legacy/play/src/base/activities/puzzle/actions.rs.
// How a piece is found: each piece is drawn on a canvas that never shows, in the colour that is its index, and the pixel
// under the pointer names it.
// Consumers: state.ts, puzzle.tsx. Cases: puzzle.test.tsx.
import { index, rethrowIfCrash } from "../../../../../../lib/crash";
import { Drag, type DragPoint } from "../../../../../../lib/drag";
import { addTranslation, denormalizeMatrix, getTranslation, MATRIX_IDENTITY, translate } from "../../../../../../lib/math/mat4";
import { distance } from "../../../../../../lib/math/vec2";
import { getPxNormalized, getResizeInfo, type Pair, type ResizeInfo } from "../../../../../../lib/stage";
import { logInfo } from "../../../../../shell/play/log";
import { applyTransformMat4, clipSingleShape, drawSingleShape } from "../../../../../systems/traces/canvas";
import { PUZZLE_DISTANCE_THRESHOLD, PUZZLE_FINISH_DELAY, PUZZLE_PREVIEW_DURATION } from "../../../config";
import { allowStageClick, jump } from "../../actions";
import { createAnimation } from "../../animation";
import { playClipOnEnded, playNegativeSidefx, playPositiveSidefx } from "../../audio/actions";
import { activityMediaUrl } from "../../state";
import type { Puzzle, PuzzleGame, PuzzleItem } from "./state";

/** px a pointer moves before its piece does. */
export const DRAG_MOVE_THRESHOLD_PX = 20;

// Legacy behavior: entry/module/legacy/play/src/base/activities/puzzle/dom.rs:20-31 (PB-Q-legacy-17): the preview does not wait for this: it plays behind the play button.
export function start(state: Puzzle): void {
  const { base, raw } = state;
  if (raw.show_preview) logInfo("showing preview...");
  if (raw.audio_filename !== undefined) {
    playSound(state, raw.audio_filename, () => {
      const phase = state.phase.get();
      if (phase.kind === "Playing") evaluateAll(phase.game);
    });
  }
  allowStageClick(base);
}

function playSound(state: Puzzle, file: string, onEnded: () => void): void {
  state.isAudioPlaying = true;
  playClipOnEnded(state.base.audio, activityMediaUrl(state.base, file), () => {
    state.isAudioPlaying = false;
    onEnded();
  });
}

// ---------- drawing ----------

/** The placed pieces, the others, and the dragged one on top. */
function drawnItems({ lockedItems, freeItems, dragIndex }: PuzzleGame): readonly PuzzleItem[] {
  const items = [...lockedItems, ...freeItems.filter((_, at) => at !== dragIndex)];
  return dragIndex === undefined ? items : [...items, index(freeItems, dragIndex)];
}

function sizeCanvas({ canvas }: CanvasRenderingContext2D, info: ResizeInfo): void {
  canvas.width = Math.trunc(info.width);
  canvas.height = Math.trunc(info.height);
}

/** In the place of the piece, until ctx.restore(). */
function moveTo(ctx: CanvasRenderingContext2D, item: PuzzleItem, info: ResizeInfo): void {
  ctx.save();
  applyTransformMat4(ctx, denormalizeMatrix(item.matrix, info));
}

export function draw(game: PuzzleGame, info: ResizeInfo): void {
  const { ctx, picture } = game;
  sizeCanvas(ctx, info);
  const drawPicture = (): void => ctx.drawImage(picture, 0, 0, info.width, info.height);
  drawPicture();
  // The holes. Only path commands paint here: the other shapes are added to the current path, which nothing fills.
  ctx.fillStyle = "black";
  for (const { raw } of game.freeItems) drawSingleShape(ctx, info, raw.hotspot.shape);
  for (const item of drawnItems(game)) {
    moveTo(ctx, item, info);
    clipSingleShape(ctx, info, item.raw.hotspot.shape);
    drawPicture();
    ctx.restore();
  }
}

/** Slow, so it runs only when the pointer goes down. */
function drawClickDetection({ clickCtx: ctx, freeItems }: PuzzleGame, info: ResizeInfo): void {
  sizeCanvas(ctx, info);
  ctx.clearRect(0, 0, info.width, info.height);
  freeItems.forEach((item, at) => {
    moveTo(ctx, item, info);
    ctx.fillStyle = `#${at.toString(16).padStart(6, "0")}`;
    if (!drawSingleShape(ctx, info, item.raw.hotspot.shape)) ctx.fill();
    ctx.restore();
  });
}

function pixelAt(ctx: CanvasRenderingContext2D, x: number, y: number): Uint8ClampedArray | undefined {
  try {
    return ctx.getImageData(x, y, 1, 1).data;
  } catch (error) {
    rethrowIfCrash(error);
    return undefined;
  }
}

/** The index of the free piece under a point of the viewport. */
function itemAt(game: PuzzleGame, { x, y }: DragPoint): number | undefined {
  const info = getResizeInfo();
  drawClickDetection(game, info);
  const [red = 0, green = 0, blue = 0, alpha = 0] = pixelAt(game.clickCtx, x - info.x, y - info.y) ?? [];
  return alpha === 0 ? undefined : (red << 16) | (green << 8) | blue;
}

// ---------- the drag ----------

export function startDrag(game: PuzzleGame, point: DragPoint): void {
  const at = itemAt(game, point);
  if (at === undefined) return;
  // Legacy behavior: entry/module/legacy/play/src/base/activities/puzzle/actions.rs:199-202 (PB-Q-legacy-15): on the soft edge of a piece the colour can name one that is not
  // there, which is a crash.
  const item = index(game.freeItems, at);
  item.hasMoved = false;
  item.movement = [0, 0];
  item.drag = new Drag(point.x, point.y, 0, 0, true, undefined);
  // Legacy behavior: entry/module/legacy/play/src/base/activities/puzzle/actions.rs:265-282 (PB-Q-legacy-18): a piece that is only tapped plays its sound, and nothing else.
  if (item.raw.audio_filename !== undefined) playSound(game.puzzle, item.raw.audio_filename, () => evaluateAll(game));
  game.dragIndex = at;
}

export function moveDrag(game: PuzzleGame, point: DragPoint): void {
  if (game.dragIndex === undefined) return;
  moveItem(index(game.freeItems, game.dragIndex), point);
  draw(game, getResizeInfo());
}

function moveItem(item: PuzzleItem, { x, y }: DragPoint): void {
  const diff = item.drag?.update(x, y)?.diff;
  if (diff === undefined) return;
  item.movement = [item.movement[0] + diff.x, item.movement[1] + diff.y];
  let step: Pair = [diff.x, diff.y];
  if (!item.hasMoved) {
    if (item.movement[0] ** 2 + item.movement[1] ** 2 < DRAG_MOVE_THRESHOLD_PX ** 2) return;
    item.hasMoved = true;
    // The whole way so far, so that the piece is under the pointer again.
    step = item.movement;
  }
  const [stepX, stepY] = getPxNormalized(getResizeInfo(), ...step);
  item.matrix = addTranslation(item.matrix, [-stepX, -stepY, 0]);
}

export function endDrag(game: PuzzleGame): void {
  const at = game.dragIndex;
  if (at === undefined) return;
  const item = index(game.freeItems, at);
  const isDropped = item.drag !== undefined && item.hasMoved;
  item.drag = undefined;
  if (isDropped && dropItem(game.puzzle, item)) {
    game.freeItems.splice(at, 1);
    game.lockedItems.push(item);
  }
  game.dragIndex = undefined;
  draw(game, getResizeInfo());
  evaluateAll(game);
}

/** Whether the piece is in its place now. */
function dropItem({ base, raw }: Puzzle, item: PuzzleItem): boolean {
  const [x, y] = getTranslation(item.matrix);
  if (distance([x, y], [0, 0]) <= PUZZLE_DISTANCE_THRESHOLD) {
    item.matrix = MATRIX_IDENTITY;
    playPositiveSidefx(base.audio);
    return true;
  }
  if (raw.fly_back_to_origin) item.matrix = translate(item.matrix, getTranslation(item.startMatrix));
  playNegativeSidefx(base.audio);
  return false;
}

// Legacy behavior: entry/module/legacy/play/src/base/activities/puzzle/actions.rs:233-262 (PB-Q-legacy-16, PB-Q-legacy-32): asked after each drop and each sound, so a
// puzzle without pieces and sound never ends, and one that is asked twice waits twice; the first wait goes on.
export function evaluateAll({ puzzle, freeItems }: PuzzleGame): void {
  if (freeItems.length > 0) return;
  if (puzzle.isAudioPlaying) {
    logInfo("audio playing, waiting for finish before re-evaluating all");
    return;
  }
  logInfo(`all finished, waiting ${PUZZLE_FINISH_DELAY} ms before jumping`);
  setTimeout(() => jump(puzzle.base, puzzle.raw.jump_index), PUZZLE_FINISH_DELAY);
}

// ---------- the preview ----------

/** Puts the pieces in their places, for the whole picture before the preview moves them. */
export function placeAll(game: PuzzleGame): void {
  for (const item of game.freeItems) item.matrix = MATRIX_IDENTITY;
}

/** Moves the pieces to where they start; `onEnd` runs with the last picture. */
export function startPreview(game: PuzzleGame, onEnd: () => void): void {
  const show = (progress: number): void => {
    for (const item of game.freeItems) {
      const [x, y, z] = getTranslation(item.startMatrix);
      item.matrix = translate(item.matrix, [x * progress, y * progress, z]);
    }
    draw(game, getResizeInfo());
    if (progress === 1) onEnd();
  };
  show(0);
  createAnimation(PUZZLE_PREVIEW_DURATION, show).animateTo(1);
}
