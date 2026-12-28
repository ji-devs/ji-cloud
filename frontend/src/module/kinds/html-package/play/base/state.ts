// The state of a play of a Custom Activity: its package, and when it may start.
//
// Consumers: ../index.ts, ./view.tsx. Cases: ../index.test.tsx.
import type { HtmlPackageId, JiAnswer, JiEvent, ModuleAssist } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { htmlPackagesUrl, REMOTE_TARGET } from "../../../../../lib/env";
import { isInIframe } from "../../../../../lib/iframe";
import { isScreenshotUrl } from "../../../../../lib/screenshot";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import { DEFAULT_MODULE_CONFIG, type InitFromRawArgs, type PlayBase } from "../../../../shell/play/entry/state";
import type { RawData } from "../../body";
import { createRelay, type Readiness, type Relay } from "./relay";

export interface Base extends PlayBase {
  readonly instructions: ModuleAssist;
  readonly packageId: HtmlPackageId | undefined;
  /** No JIG player is around it, or a picture is being made: nothing comes before the play. */
  readonly startsAtOnce: boolean;
  /** A picture of it is being made: it fills the stage, as there are no player buttons to leave room for. */
  readonly isPictured: boolean;
  /** What the package said about it; undefined if it says nothing. */
  readonly readiness: Mutable<Readiness | undefined>;
  /** The messages between the package and the JIG player. */
  readonly relay: Relay;
  /** The package's frame while it is in the page. */
  frame: HTMLIFrameElement | undefined;
}

export function createBase({ moduleId, stableModuleId, playPhase, raw, source }: InitFromRawArgs<RawData>): Base {
  const { instructions, package: played } = unwrapJi(raw.content);
  const readiness = createMutable<Readiness | undefined>(undefined);
  const relay = createRelay({
    playPhase,
    onReadiness: (now) => readiness.set(now),
    hasJigPlayer: source === "Load" && isInIframe(),
    // The frame has no origin that could be named, and nothing it is told is a secret.
    tell: (message: JiAnswer | JiEvent) => base.frame?.contentWindow?.postMessage(message, "*"),
  });
  const base: Base = {
    moduleId,
    stableModuleId,
    playPhase,
    instructions,
    packageId: played?.id,
    startsAtOnce: source !== "Load" || isScreenshotUrl(),
    isPictured: isScreenshotUrl(),
    getModuleAssist: () => instructions,
    getModuleConfig: () => ({ ...DEFAULT_MODULE_CONFIG, navigation_handler: relay.navigationHandler() }),
    readiness,
    relay,
    frame: undefined,
  };
  return base;
}

/** Where all packages are. */
export const packagesUrl = (): string => `${htmlPackagesUrl(REMOTE_TARGET)}/`;

export const pageOf = (id: HtmlPackageId): string => `${packagesUrl()}${id}/index.html`;

/** Reactive: once it has started, it stays, also when the time is up. */
export function hasStarted(base: Base): boolean {
  const phase = base.playPhase.signal();
  return base.startsAtOnce || phase === "Playing" || typeof phase === "object";
}
