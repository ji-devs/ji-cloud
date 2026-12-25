// The state of the Legacy player: the slide, its listeners and its GIF workers.
//
// Owns: entry/module/legacy/play/src/base/state.rs. The slide and its media come from the legacy host, by the game and
// slide id of the saved module.
// The Legacy player shares only the play shell, the audio mixer, the traces' geometry, the overlay and the YouTube links
// with the other kinds: its stickers and activities have a data model of their own.
// Consumers: ../index.ts, base.tsx and everything below. Cases: state.test.ts.
import type { LegacyModuleData, Slide } from "../../../../contract/index";
import { handleCrash, unwrapJi } from "../../../../lib/crash";
import { legacyCdnUrl } from "../../../../lib/path";
import type { InitFromRawArgs, PlayBase } from "../../../shell/play/entry/state";
import { setPlayPhase } from "../../../shell/play/entry/state";
import { logInfo, logWarn } from "../../../shell/play/log";
import { MAX_WORKERS } from "../config";
import type { StageClick, StageClickContinuation } from "./actions";
import { createAudioManager, type AudioManager } from "./audio/state";
import { fetchJson } from "./fetch-json";
import { decodeSlide } from "./slide";

export interface Base extends PlayBase {
  readonly gameId: string;
  readonly slideId: string;
  readonly slide: Slide;
  readonly audio: AudioManager;
  readonly workers: WorkerPool;
  /** The slide could not be loaded: it's empty, and the player says so. */
  readonly isMissing: boolean;
  /** Run when the play starts, in this order. */
  readonly startListeners: (() => void)[];
  /** The play was started before the slide was drawn, as in a preview: the listeners run once it is. */
  isStartDue: boolean;
  isShown: boolean;
  /** Asked in this order: the topmost sticker first, the activity last. */
  readonly stageClickListeners: ((click: StageClick) => StageClickContinuation)[];
  isStageClickAllowed: boolean;
  hasNavigated: boolean;
}

export interface WorkerPool {
  get(): Worker;
}

/** get_worker: a new one for each caller until there are enough, then the made ones in turn. */
export function createWorkerPool(make: () => Worker): WorkerPool {
  const list: Worker[] = [];
  let current = 0;
  return {
    get: () => {
      if (list.length < MAX_WORKERS) list.push(make());
      const worker = unwrapJi(list[current]);
      current = (current + 1) % MAX_WORKERS;
      return worker;
    },
  };
}

/** The slide id as the media folder has it: older saved modules carry slashes. */
export function slideIdOf(raw: LegacyModuleData): string {
  return raw.slide_id.replace(/^\/+|\/+$/g, "").replaceAll("/", "-");
}

const EMPTY_SLIDE: Slide = { image_full: "", design: { bgs: [], stickers: [] } };
/** ms after which a slide shows even if some of its pictures are still on their way. */
const PRELOAD_LIMIT = 10_000;

/** What the player takes from the shell. */
export type BaseArgs = Pick<InitFromRawArgs<LegacyModuleData>, "moduleId" | "stableModuleId" | "playPhase" | "raw">;

export function createBaseWith(args: BaseArgs, slide: Slide | undefined, makeWorker: () => Worker): Base {
  const base: Base = {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    playPhase: args.playPhase,
    gameId: args.raw.game_id,
    slideId: slideIdOf(args.raw),
    slide: slide ?? EMPTY_SLIDE,
    audio: createAudioManager(),
    workers: createWorkerPool(makeWorker),
    isMissing: slide === undefined,
    startListeners: [],
    isStartDue: false,
    isShown: false,
    stageClickListeners: [],
    isStageClickAllowed: false,
    hasNavigated: false,
    play: () => {
      if (!base.isShown) {
        base.isStartDue = true;
        return;
      }
      for (const start of base.startListeners) start();
    },
  };
  return base;
}

/** The slide is drawn, and its listeners are there. */
export function markShown(base: Base): void {
  base.isShown = true;
  if (base.isStartDue) base.play?.();
}

/** Settles when the picture is here, and also when it can't be. */
function loadPicture(src: string): Promise<void> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = image.onerror = () => resolve();
    image.src = src;
  });
}

/** The slide shows behind "Please wait..." until its pictures are here. */
async function preload(base: Base): Promise<void> {
  const { image_full, design } = base.slide;
  const stickers = design.stickers.filter(({ filename, animation }) => filename !== "" && animation === undefined).map(({ filename }) => filename);
  const pictures = base.isMissing ? [] : [image_full, ...design.bgs, ...stickers].map((path) => loadPicture(designMediaUrl(base, path)));
  await Promise.race([Promise.all(pictures), new Promise((resolve) => setTimeout(resolve, PRELOAD_LIMIT))]);
  if (base.playPhase.get() === "Preload") setPlayPhase(base.playPhase, "Init");
}

/** Base::new. */
export async function createBase(args: BaseArgs, makeWorker: () => Worker): Promise<Base> {
  const url = legacyCdnUrl(`${args.raw.game_id}/json/slides/${slideIdOf(args.raw)}.json`);
  logInfo(`loading ${url}`);
  const file = await fetchJson(url);
  const slide = file.ok ? decodeSlide(file.value) : file;
  if (!slide.ok) logWarn(`the slide ${url} can't be read: ${String(slide.error)}`);
  const base = createBaseWith(args, slide.ok ? slide.value : undefined, makeWorker);
  void preload(base).then(undefined, handleCrash);
  return base;
}

export function insertStageClickListener(base: Base, listener: (click: StageClick) => StageClickContinuation): void {
  base.stageClickListeners.unshift(listener);
}

export function activityMediaUrl(base: Base, path: string): string {
  return designMediaUrl(base, `activity/${path}`);
}

export function designMediaUrl(base: Base, path: string): string {
  return legacyCdnUrl(`${base.gameId}/media/slides/${base.slideId}/${path}`);
}
