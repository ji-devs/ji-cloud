// What the JIG player shows, worked out from its state.
//
// Consumers: jig-player and its parts. Cases: view.test.ts.
import type { AssessReviewDeal, DraftOrLive, JigId, JigResponse, LiteModule } from "../../../../contract/index";
import { assessReviewDealToParams } from "../../../../contract/index";
import { REMOTE_TARGET, spaIframe, type RemoteTarget } from "../../../../lib/env";
import { VIDEO_PLAYBACK_SESSION_PARAM } from "../../../../lib/iframe";
import { addJigPassTo } from "../../../../lib/jig-pass";
import { routeToString } from "../../../../lib/routes";
import { parseUrl } from "./actions";
import type { PlayModuleAssist } from "./state";

export const STR_DEFAULT_INSTRUCTIONS = "1, 2, 3 Go!";

/**
 * Legacy behavior: a local build shows this page while no JIG is there, also when the person may not play it
 * (frontend/apps/crates/entry/asset/play/src/debug.rs:8-15, PB-Q-asset-play-39).
 */
const LOCAL_EMPTY_MODULE_URL = "http://localhost:4105/module/legacy/play/debug";

export function emptyModuleUrl(target: RemoteTarget = REMOTE_TARGET): string {
  return target === "local" ? LOCAL_EMPTY_MODULE_URL : "";
}

export interface ModuleFrame {
  readonly jigId: JigId;
  readonly module: LiteModule;
  readonly draftOrLive: DraftOrLive;
  readonly videoSession: string;
  readonly deal: AssessReviewDeal | undefined;
}

/**
 * External contract: the URL of a module's player, its parameters and the pass of a student's JIG.
 * Legacy behavior: the player's direction and scoring are not passed on
 * (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:248-269, PB-Q-asset-play-44).
 */
export function moduleUrl({ jigId, module, draftOrLive, videoSession, deal }: ModuleFrame): string {
  const route = routeToString({ Module: { Play: [module.kind, { JigId: jigId }, module.id] } });
  const url = parseUrl(spaIframe(REMOTE_TARGET, draftOrLive === "draft" ? `${route}?draft_or_live=draft` : route));
  url.searchParams.set(VIDEO_PLAYBACK_SESSION_PARAM, videoSession);
  if (deal !== undefined) {
    for (const [name, value] of Object.entries(assessReviewDealToParams(deal))) url.searchParams.set(name, value);
  }
  addJigPassTo(url);
  return url.href;
}

/**
 * Whether the frame shows, and not the message about empty content: also without a JIG or without the module.
 * Legacy behavior: a Legacy module always counts as complete
 * (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:526, PB-Q-asset-play-21).
 */
export function isModuleValid(jig: JigResponse | null, activeModule: number | null): boolean {
  const module = activeModule === null ? undefined : jig?.jigData.modules[activeModule];
  return module === undefined || module.is_complete || module.kind === "Legacy";
}

/**
 * Legacy behavior: the first module decides, not the open one
 * (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:138-147, PB-Q-asset-play-20).
 */
export function isLegacyJig(jig: JigResponse | null): boolean {
  return jig?.jigData.modules[0]?.kind === "Legacy";
}

/**
 * The bar's percentage. Modules this play skips do not count.
 * Legacy behavior: the open module counts as played, so the first is not 0 and the last is 100
 * (frontend/apps/crates/entry/asset/play/src/jig/dom.rs:559-592, PB-Q-asset-play-16).
 */
export function progressPercent(moduleCount: number, activeModule: number | null, isSkipped: (index: number) => boolean): number {
  if (activeModule === null) return 0;
  const played = Array.from({ length: moduleCount }, (_, index) => index).filter((index) => !isSkipped(index));
  const length = Math.max(played.length, 1);
  const found = played.findIndex((index) => index >= activeModule);
  const position = found === -1 ? length - 1 : found;
  // Single precision, as the percentage was always worked out.
  const step = Math.fround(100 / length);
  return Math.round(Math.fround(Math.fround(position * step) + step));
}

/** The done popup's percentage; undefined without points to earn. Points a module reports twice can take it over 100. */
export function scorePercentage(points: number, maxPoints: number): number | undefined {
  return maxPoints > 0 ? Math.round((points / maxPoints) * 100) : undefined;
}

/** The assist popup's text; undefined leaves it empty. */
export function assistText(assist: PlayModuleAssist): string | undefined {
  return assist.text ?? (assist.type === "Instructions" ? STR_DEFAULT_INSTRUCTIONS : undefined);
}
