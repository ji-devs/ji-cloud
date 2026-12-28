// Clicks on the stage, and the way to another slide (entry/module/legacy/play/src/base/actions.rs).
// Consumers: every sticker and activity. Cases: state.test.ts.
import type { ModuleToJigPlayerMessage } from "../../../../contract/index";
import { postToJigPlayer } from "../../../../lib/iframe";
import { logInfo } from "../../../shell/play/log";
import type { Base } from "./state";

/** Viewport px, whole numbers. */
export interface StageClick {
  readonly x: number;
  readonly y: number;
}

/** "Stop" keeps the click from the listeners after this one. */
export type StageClickContinuation = "KeepGoing" | "Stop";

/** The next slide, or the one with this index. */
export type NavigationTarget = "Next" | { readonly index: number };

export function clickStage(base: Base, click: StageClick): void {
  if (!base.isStageClickAllowed) return;
  for (const listener of base.stageClickListeners) {
    if (listener(click) === "Stop") break;
  }
}

export function allowStageClick(base: Base): void {
  base.isStageClickAllowed = true;
}

/** Only the first call of a page asks the JIG player for anything. */
export function navigate(base: Base, target: NavigationTarget): void {
  if (base.hasNavigated) return;
  base.hasNavigated = true;
  base.audio.bg.set(undefined);
  const message: ModuleToJigPlayerMessage = target === "Next" ? "Next" : { JumpToIndex: target.index };
  postToJigPlayer(message);
}

/** Goes where an activity's optional jump_index says. */
export function jump(base: Base, index: number | undefined): void {
  logInfo(index === undefined ? "going next!" : `going to index ${index}!`);
  navigate(base, index === undefined ? "Next" : { index });
}
