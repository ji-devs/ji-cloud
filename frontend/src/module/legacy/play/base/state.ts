// The state of the Legacy player: the slide, its listeners and its GIF workers.
//
// Owns: entry/module/legacy/play/src/base/state.rs. The slide and its media come from the legacy host, by the game and
// slide id of the saved module.
// The Legacy player shares only the play shell, the audio mixer, the traces' geometry, the overlay and the YouTube links
// with the other kinds: its stickers and activities have a data model of their own.
// Consumers: ../index.ts, base.tsx and everything below. Cases: state.test.ts.
import type { LegacyModuleData, Slide } from "../../../../contract/index";
import { unwrapJi, unwrapOkJi } from "../../../../lib/crash";
import { legacyCdnUrl } from "../../../../lib/path";
import type { InitFromRawArgs, PlayBase } from "../../../shell/play/entry/state";
import { setPlayPhase } from "../../../shell/play/entry/state";
import { logInfo } from "../../../shell/play/log";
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
  /** A click on the design's empty ground. */
  bgClickListener: (() => void) | undefined;
  /** Run when the play starts, in this order. */
  readonly startListeners: (() => void)[];
  /** Asked in this order: the last one added is the first. */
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
      if (list.length <= MAX_WORKERS) {
        const worker = make();
        list.push(worker);
        return worker;
      }
      // At the end the first one is given without being counted, so it is given twice in each round.
      const at = current >= list.length ? 0 : current;
      current = current >= list.length ? 0 : current + 1;
      return unwrapJi(list[at]);
    },
  };
}

/** The slide id as the media folder has it: older saved modules carry slashes. */
export function slideIdOf(raw: LegacyModuleData): string {
  return raw.slide_id.replace(/^\/+|\/+$/g, "").replaceAll("/", "-");
}

/** What the player takes from the shell. */
export type BaseArgs = Pick<InitFromRawArgs<LegacyModuleData>, "moduleId" | "stableModuleId" | "playPhase" | "raw">;

export function createBaseWith(args: BaseArgs, slide: Slide, makeWorker: () => Worker): Base {
  const base: Base = {
    moduleId: args.moduleId,
    stableModuleId: args.stableModuleId,
    playPhase: args.playPhase,
    gameId: args.raw.game_id,
    slideId: slideIdOf(args.raw),
    slide,
    audio: createAudioManager(),
    workers: createWorkerPool(makeWorker),
    bgClickListener: undefined,
    startListeners: [],
    stageClickListeners: [],
    isStageClickAllowed: false,
    hasNavigated: false,
    play: () => {
      for (const start of base.startListeners) start();
    },
  };
  return base;
}

/** Base::new. Anything but a readable slide is a crash. */
// Legacy behavior: entry/module/legacy/play/src/base/state.rs:112-120 (PB-Q-legacy-26): the preload ends as soon as the slide is
// here, before any of its media.
export async function createBase(args: BaseArgs, makeWorker: () => Worker): Promise<Base> {
  const url = legacyCdnUrl(`${args.raw.game_id}/json/slides/${slideIdOf(args.raw)}.json`);
  logInfo(`loading ${url}`);
  const base = createBaseWith(args, unwrapOkJi(decodeSlide(unwrapOkJi(await fetchJson(url)))), makeWorker);
  setPlayPhase(base.playPhase, "Init");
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
