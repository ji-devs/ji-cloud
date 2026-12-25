// The state of an animation sticker: a GIF that a worker decodes and this page draws.
//
// Owns: entry/module/legacy/play/src/base/design/sticker/animation/state.rs. How it works: the worker gives the size and
// the frames' places; the canvas appears; each frame is asked for with the pixels of the canvas so far, comes back with
// the new frame in them, is drawn, and is kept, so that later rounds do not ask. A GIF that waits for a tap decodes too.
// Legacy behavior: entry/module/legacy/play/src/base/design/sticker/animation/actions.rs:294-335 (PB-Q-legacy-23): the round of frames never stops, also while nothing plays.
// Consumers: animation.tsx, actions.ts. Cases: animation.test.tsx.
import {
  gifWorkerReceivers,
  tryDecode,
  type Animation,
  type FrameInfo,
  type GifWorkerEvent,
  type HideToggle,
  type LegacyDesignSticker,
} from "../../../../../../../contract/index";
import { unwrapJi } from "../../../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { Pair } from "../../../../../../../lib/stage";
import { designMediaUrl, type Base } from "../../../state";
import { paint } from "./actions";

export interface AnimationPlayer {
  readonly base: Base;
  readonly raw: LegacyDesignSticker;
  /** The GIF's own size, once the worker has read it. */
  readonly size: Mutable<Pair | null>;
  readonly controller: Controller;
  /** One worker serves several players: this names the messages of this one. */
  readonly workerId: number;
  readonly worker: Worker;
  /** The canvas that shows. */
  paintCtx: CanvasRenderingContext2D | undefined;
  /** The canvas that holds every frame as decoded so far. */
  workCtx: CanvasRenderingContext2D | undefined;
  /** When the frame of now was asked for. */
  blitTime: number;
  readonly frames: ImageData[];
  previousFrameInfo: FrameInfo | undefined;
  previousFrameData: ImageData | undefined;
  lastPaintData: ImageData | undefined;
  frameInfos: readonly FrameInfo[];
  timer: ReturnType<typeof setTimeout> | undefined;
}

export interface Controller {
  element: Element | undefined;
  readonly animation: Animation;
  readonly hidden: Mutable<boolean>;
  hasToggledOnce: boolean;
  hasFinishedOnce: boolean;
  frameIndex: number;
  /** Whether new frames show. False again after a round of a GIF that plays once. */
  isPlaying: boolean;
  readonly hideToggle: HideToggle | undefined;
  readonly audioFilename: string | undefined;
  readonly isInteractive: boolean;
}

function createController(raw: LegacyDesignSticker, animation: Animation): Controller {
  return {
    element: undefined,
    animation,
    hidden: createMutable(raw.hide),
    hasToggledOnce: false,
    hasFinishedOnce: false,
    frameIndex: 0,
    isPlaying: false,
    hideToggle: raw.hide_toggle,
    audioFilename: raw.audio_filename,
    isInteractive: raw.hide_toggle !== undefined || raw.audio_filename !== undefined || animation.tap,
  };
}

let nextWorkerId = 0;

/** The pixels of a frame_resp message, when it is one for this player; undefined for any other message. */
function frameResponse(message: unknown): { readonly id: unknown; readonly pixels: ImageData } | undefined {
  const body: unknown = typeof message === "object" && message !== null ? Reflect.get(message, "data") : undefined;
  if (typeof body !== "object" || body === null || Reflect.get(body, "kind") !== "frame_resp") return undefined;
  const content: unknown = unwrapJi(Reflect.get(body, "data"));
  if (typeof content !== "object" || content === null) return undefined;
  const pixels: unknown = Reflect.get(content, "img_data");
  return pixels instanceof ImageData ? { id: Reflect.get(content, "id"), pixels } : undefined;
}

export function createAnimationPlayer(base: Base, raw: LegacyDesignSticker, animation: Animation): AnimationPlayer {
  const player: AnimationPlayer = {
    base,
    raw,
    size: createMutable<Pair | null>(null),
    controller: createController(raw, animation),
    workerId: nextWorkerId++,
    worker: base.workers.get(),
    paintCtx: undefined,
    workCtx: undefined,
    blitTime: 0,
    frames: [],
    previousFrameInfo: undefined,
    previousFrameData: undefined,
    lastPaintData: undefined,
    frameInfos: [],
    timer: undefined,
  };
  const { worker, workerId, controller } = player;

  worker.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    const response = frameResponse(data);
    if (response !== undefined) {
      if (response.id !== workerId) return;
      paint(player, response.pixels, true);
      player.frames.push(response.pixels);
      return;
    }
    const { schema, version } = gifWorkerReceivers["gif-worker-main"];
    const message = tryDecode(schema, data, version);
    if (!message.ok || message.value.data.kind !== "init") return;
    const [id, width, height, frameInfos] = message.value.data.data;
    if (id !== workerId) return;
    player.frameInfos = frameInfos;
    // Legacy behavior: entry/module/legacy/play/src/base/design/sticker/animation/state.rs:187-188 (PB-Q-legacy-02): the saved size counts for nothing.
    player.size.set([width, height]);
  });
  const load: GifWorkerEvent = { data: { kind: "load", data: [workerId, designMediaUrl(base, raw.filename)] } };
  worker.postMessage(load);

  base.startListeners.push(() => {
    if (raw.hide || animation.tap) return;
    controller.frameIndex = 0;
    controller.isPlaying = true;
  });
  return player;
}
