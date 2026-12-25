// The clicks and the frames of an animation sticker (entry/module/legacy/play/src/base/design/sticker/animation/actions.rs).
// Consumers: state.ts, animation.tsx. Cases: animation.test.tsx.
import type { FrameInfo, GifWorkerFrameRequest } from "../../../../../../../contract/index";
import { unwrapJi } from "../../../../../../../lib/crash";
import { logInfo } from "../../../../../../shell/play/log";
import type { StageClick, StageClickContinuation } from "../../../actions";
import { playClipNextTick } from "../../../audio/actions";
import { designMediaUrl } from "../../../state";
import { isClickOn } from "../helpers";
import type { AnimationPlayer, Controller } from "./state";

/** What plays after a click: the animation, and the sound. */
// Legacy behavior: entry/module/legacy/play/src/base/design/sticker/animation/actions.rs:56-70 (PB-Q-legacy-24): it goes by whether the sticker is hidden after the click, so
// the click that hides it stops both and the one that shows it starts them.
function afterClick({ hidden, isPlaying, animation, hasFinishedOnce }: Controller): { readonly animation: boolean; readonly sound: boolean } {
  if (hidden.get()) return { animation: false, sound: false };
  if (animation.tap) return { animation: !isPlaying, sound: !isPlaying };
  if (animation.once && hasFinishedOnce) return { animation: false, sound: !isPlaying };
  return { animation: true, sound: true };
}

export function handleClick({ base, controller }: AnimationPlayer, click: StageClick): StageClickContinuation {
  if (!isClickOn(controller.element, click) || !controller.isInteractive) return "KeepGoing";
  const { hideToggle, hidden, audioFilename } = controller;
  const isToggled = hideToggle !== undefined && (!controller.hasToggledOnce || hideToggle === "always");
  if (isToggled) hidden.set(!hidden.get());
  controller.hasToggledOnce = true;

  const plays = afterClick(controller);
  controller.isPlaying = plays.animation;
  // A tap starts from the first frame, because the sound may be timed to it.
  if (plays.animation && controller.animation.tap) controller.frameIndex = 0;
  logInfo(`has audio: ${audioFilename !== undefined}`);
  if (plays.sound && audioFilename !== undefined) playClipNextTick(base.audio, designMediaUrl(base, audioFilename));
  return isToggled ? "Stop" : "KeepGoing";
}

function currentFrame({ controller, frameInfos }: AnimationPlayer): FrameInfo {
  return unwrapJi(frameInfos[controller.frameIndex]);
}

function putFrame(ctx: CanvasRenderingContext2D, pixels: ImageData, { x, y, width, height }: FrameInfo): void {
  ctx.putImageData(pixels, 0, 0, x, y, width, height);
}

/** Draws the frame of now from the kept ones, or asks the worker for it. */
export function requestFrame(player: AnimationPlayer): void {
  player.blitTime = performance.now();
  const { frameIndex } = player.controller;
  currentFrame(player);
  const kept = player.frames[frameIndex];
  if (kept !== undefined) {
    paint(player, kept, false);
    return;
  }
  const request: GifWorkerFrameRequest<ImageData> = {
    data: { kind: "frame_req", data: { img_data: prepareFrame(player), frame_index: frameIndex, id: player.workerId } },
  };
  player.worker.postMessage(request);
}

export function repaintForHidden(player: AnimationPlayer, isHidden: boolean): void {
  const ctx = unwrapJi(player.paintCtx);
  if (isHidden) ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  else if (player.lastPaintData !== undefined) putFrame(ctx, player.lastPaintData, currentFrame(player));
}

/** `isNew`: the frame comes from the worker, so the working canvas takes it too. */
export function paint(player: AnimationPlayer, pixels: ImageData, isNew: boolean): void {
  const { controller } = player;
  const { frameIndex } = controller;
  const frame = currentFrame(player);
  if (isNew) {
    const ctx = unwrapJi(player.workCtx);
    if (frameIndex === 0) ctx.clearRect(0, 0, ...unwrapJi(player.size.get()));
    putFrame(ctx, pixels, frame);
  }
  const ctx = unwrapJi(player.paintCtx);
  // The first frame shows also when nothing plays yet.
  if (!controller.hidden.get() && ((frameIndex === 0 && isNew) || controller.isPlaying)) putFrame(ctx, pixels, frame);
  player.lastPaintData = pixels;
  nextFrame(player);
}

/** What the next frame is drawn on, after the frame before it was disposed of the way it asks for. */
function prepareFrame(player: AnimationPlayer): ImageData {
  const ctx = unwrapJi(player.workCtx);
  const [width, height] = unwrapJi(player.size.get());
  const { frameIndex } = player.controller;
  if (frameIndex === 0) ctx.clearRect(0, 0, width, height);
  const previous = player.previousFrameInfo;
  player.previousFrameInfo = currentFrame(player);
  // 0 and 1 leave the frame. 2 is "restore to background", which is transparent in the browsers' own players.
  if (previous?.disposal === 2) ctx.clearRect(previous.x, previous.y, previous.width, previous.height);
  // 3 is "restore to previous": the last frame that was not disposed of, or the first.
  if (previous?.disposal === 3) logInfo("should restore!");
  if (previous?.disposal === 3 && player.previousFrameData !== undefined) ctx.putImageData(player.previousFrameData, 0, 0);
  if (frameIndex === 0 || (previous !== undefined && previous.disposal < 2)) player.previousFrameData = ctx.getImageData(0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

function nextFrame(player: AnimationPlayer): void {
  const { controller, frameInfos } = player;
  const { frameIndex } = controller;
  controller.frameIndex = frameIndex + 1;
  if (frameIndex === frameInfos.length - 1) {
    if (controller.isPlaying) {
      controller.hasFinishedOnce = true;
      if (controller.animation.once) controller.isPlaying = false;
    }
    controller.frameIndex = 0;
  }
  // The GIF counts in hundredths of a second.
  const delay = Math.max(unwrapJi(frameInfos[frameIndex]).delay * 10 - (performance.now() - player.blitTime), 0);
  clearTimeout(player.timer);
  player.timer = setTimeout(() => requestFrame(player), Math.trunc(delay));
}
