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

/** What plays after a click: the animation, and the sound. The click that hides the sticker still sounds. */
function afterClick({ hidden, isPlaying, animation }: Controller, isToggled: boolean): { readonly animation: boolean; readonly sound: boolean } {
  if (hidden.get()) return { animation: false, sound: isToggled };
  if (animation.tap) return { animation: !isPlaying, sound: !isPlaying };
  return { animation: true, sound: true };
}

export function handleClick(player: AnimationPlayer, click: StageClick): StageClickContinuation {
  const { base, controller } = player;
  if (!isClickOn(controller.element, click) || !controller.isInteractive) return "KeepGoing";
  const { hideToggle, hidden, audioFilename } = controller;
  const isToggled = hideToggle !== undefined && (!controller.hasToggledOnce || hideToggle === "always");
  if (isToggled) hidden.set(!hidden.get());
  controller.hasToggledOnce = true;

  const { isPlaying: wasPlaying, animation } = controller;
  const plays = afterClick(controller, isToggled);
  controller.isPlaying = plays.animation;
  // From the first frame, because the sound may be timed to it.
  if (plays.animation && !wasPlaying && (animation.tap || animation.once)) controller.frameIndex = 0;
  if (plays.animation) resume(player);
  logInfo(`has audio: ${audioFilename !== undefined}`);
  if (plays.sound && audioFilename !== undefined) playClipNextTick(base.audio, designMediaUrl(base, audioFilename));
  return hidden.get() && !isToggled ? "KeepGoing" : "Stop";
}

function currentFrame({ controller, frameInfos }: AnimationPlayer): FrameInfo {
  return unwrapJi(frameInfos[controller.frameIndex]);
}

/** Goes on with the round of frames after it stopped; before the canvas is there, nothing. */
export function resume(player: AnimationPlayer): void {
  if (player.isPaused) requestFrame(player);
}

/** Draws the frame of now from the kept ones, or asks the worker for it. */
export function requestFrame(player: AnimationPlayer): void {
  player.isPaused = false;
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
  else if (player.lastPaintData !== undefined) ctx.putImageData(player.lastPaintData, 0, 0);
}

/** `pixels` is the whole picture. `isNew`: the frame comes from the worker, so the working canvas takes it too. */
export function paint(player: AnimationPlayer, pixels: ImageData, isNew: boolean): void {
  const { controller } = player;
  const { frameIndex } = controller;
  if (isNew) unwrapJi(player.workCtx).putImageData(pixels, 0, 0);
  const ctx = unwrapJi(player.paintCtx);
  // The first frame shows also when nothing plays yet.
  if (!controller.hidden.get() && ((frameIndex === 0 && isNew) || controller.isPlaying)) ctx.putImageData(pixels, 0, 0);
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
  // 3 is "restore to previous": what the canvas held before that frame was drawn.
  if (previous?.disposal === 3 && player.previousFrameData !== undefined) ctx.putImageData(player.previousFrameData, 0, 0);
  else player.previousFrameData = ctx.getImageData(0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

function nextFrame(player: AnimationPlayer): void {
  const { controller, frameInfos } = player;
  const { frameIndex } = controller;
  controller.frameIndex = frameIndex + 1;
  if (frameIndex === frameInfos.length - 1) {
    if (controller.animation.once) controller.isPlaying = false;
    controller.frameIndex = 0;
  }
  // Every frame is kept and nothing plays: the round goes on with a click or the start.
  if (!controller.isPlaying && player.frames.length >= frameInfos.length) {
    player.isPaused = true;
    return;
  }
  // The GIF counts in hundredths of a second.
  const delay = Math.max(unwrapJi(frameInfos[frameIndex]).delay * 10 - (performance.now() - player.blitTime), 0);
  clearTimeout(player.timer);
  player.timer = setTimeout(() => requestFrame(player), Math.trunc(delay));
}
