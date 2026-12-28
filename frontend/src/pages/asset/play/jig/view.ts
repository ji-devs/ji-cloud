// What the JIG player shows, worked out from its state.
//
// Consumers: jig-player and its parts. Cases: view.test.ts.
import type { AssessReviewDeal, DraftOrLive, JigId, JigResponse, LiteModule, ModuleKind } from "../../../../contract/index";
import { assessReviewDealToParams } from "../../../../contract/index";
import { REMOTE_TARGET, spaIframe } from "../../../../lib/env";
import { VIDEO_PLAYBACK_SESSION_PARAM } from "../../../../lib/iframe";
import { addJigPassTo } from "../../../../lib/jig-pass";
import { moduleKindHasScoring } from "../../../../lib/module-kind";
import { routeToString } from "../../../../lib/routes";
import { parseUrl } from "./actions";
import type { JigPlayerState, PlayModuleAssist } from "./state";

export const STR_DEFAULT_INSTRUCTIONS = "1, 2, 3 Go!";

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

/** Whether the open module is a Legacy one. */
export function isLegacyModule(jig: JigResponse | null, activeModule: number | null): boolean {
  return activeModule !== null && jig?.jigData.modules[activeModule]?.kind === "Legacy";
}

/** The bar's percentage: the modules before the open one, out of those this play does not skip. */
export function progressPercent(moduleCount: number, activeModule: number | null, isSkipped: (index: number) => boolean): number {
  if (activeModule === null) return 0;
  const played = Array.from({ length: moduleCount }, (_, index) => index).filter((index) => !isSkipped(index));
  const length = Math.max(played.length, 1);
  const found = played.findIndex((index) => index >= activeModule);
  const position = found === -1 ? length - 1 : found;
  return Math.round((position / length) * 100);
}

/** Reactive: the most points of the play. A Custom Activity, a wheel, a Dig Site or a Say It counts once it has said how many it can give. */
export function totalMaxPoints(state: JigPlayerState): number {
  return [...state.declaredPoints.signal().values()].reduce((sum, points) => sum + points, state.maxPoints.signal());
}

/** Some of these have no score, so they say it themselves. */
const SOMETIMES_SCORED: readonly ModuleKind[] = ["AlefBetWheel", "ShoreshWheel", "SayIt"];

/** Reactive: whether the open module can give points, so that they show beside it. */
export function openModuleHasScoring(state: JigPlayerState): boolean {
  const module = state.jig.signal()?.jigData.modules[state.activeModule.signal() ?? -1];
  return module !== undefined && ((moduleKindHasScoring(module.kind) && !SOMETIMES_SCORED.includes(module.kind)) || state.declaredPoints.signal().has(module.stable_id));
}

/** The done popup's percentage; undefined without points to earn. Never above 100, also when a module reports points twice. */
export function scorePercentage(points: number, maxPoints: number): number | undefined {
  return maxPoints > 0 ? Math.min(100, Math.round((points / maxPoints) * 100)) : undefined;
}

/** The assist popup's text; undefined leaves it empty. */
export function assistText(assist: PlayModuleAssist): string | undefined {
  return assist.text ?? (assist.type === "Instructions" ? STR_DEFAULT_INSTRUCTIONS : undefined);
}
