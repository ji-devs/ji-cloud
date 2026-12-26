// The state of a play of a Custom Activity: its package, and when it may start.
//
// Consumers: ../index.ts, ./view.tsx. Cases: ../index.test.tsx.
import type { HtmlPackageId, ModuleAssist } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { htmlPackagesUrl, REMOTE_TARGET } from "../../../../../lib/env";
import { isScreenshotUrl } from "../../../../../lib/screenshot";
import { isTimeUp, setPlayPhase, type InitFromRawArgs, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";

/** What the page of a package sends when the student has finished. */
const FINISHED = "finished";

export interface Base extends PlayBase {
  readonly instructions: ModuleAssist;
  readonly packageId: HtmlPackageId | undefined;
  /** No JIG player is around it, or a picture is being made: nothing comes before the play. */
  readonly startsAtOnce: boolean;
}

export function createBase({ moduleId, stableModuleId, playPhase, raw, source }: InitFromRawArgs<RawData>): Base {
  const { instructions, package: played } = unwrapJi(raw.content);
  return {
    moduleId,
    stableModuleId,
    playPhase,
    instructions,
    packageId: played?.id,
    startsAtOnce: source !== "Load" || isScreenshotUrl(),
    getModuleAssist: () => instructions,
  };
}

/** Where all packages are. */
export const packagesUrl = (): string => `${htmlPackagesUrl(REMOTE_TARGET)}/`;

export const pageOf = (id: HtmlPackageId): string => `${packagesUrl()}${id}/index.html`;

/** Reactive: once it has started, it stays, also when the time is up. */
export function hasStarted(base: Base): boolean {
  const phase = base.playPhase.signal();
  return base.startsAtOnce || phase === "Playing" || typeof phase === "object";
}

/** A message of the package. It can say one thing only. */
export function onPackageMessage(base: Base, message: unknown): void {
  if (message === FINISHED && !isTimeUp(base.playPhase)) setPlayPhase(base.playPhase, { Ending: "Next" });
}

/** What a package hears when the student pauses the JIG and goes on: its sound and motion are its own to stop. */
export type PauseWord = "pause" | "play";

/** The word for a message of the JIG player; undefined for its other messages. */
export const pauseWordOf = (message: unknown): PauseWord | undefined => (message === "Pause" ? "pause" : message === "Play" ? "play" : undefined);
