// The state of the JIG player's sidebar, and what its controls do.
//
// Consumers: sidebar and its parts. Cases: sidebar-report.test.tsx, ../jig-player.test.tsx.
import { postToPlayerPopup } from "../../../../../lib/iframe";
import type { AgeRange, JigReportType } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { createMutable, type Mutable } from "../../../../../lib/mutable";
import type { Loader } from "../env";
import type { JigPlayerState } from "../state";

/** Default: the button. Active: the form. Sent: the button and a note. */
export type ReportStatus = "Default" | "Active" | "Sent";

export interface SidebarState {
  readonly player: JigPlayerState;
  readonly open: Mutable<boolean>;
  readonly infoPopupActive: Mutable<boolean>;
  readonly reportStatus: Mutable<ReportStatus>;
  reportType: JigReportType | null;
  readonly allAges: Mutable<readonly AgeRange[]>;
  /** For the ages and the likes; the report uses the player's. */
  readonly loader: Loader;
}

export function createSidebarState(player: JigPlayerState): SidebarState {
  return {
    player,
    open: createMutable(false),
    infoPopupActive: createMutable(false),
    reportStatus: createMutable<ReportStatus>("Default"),
    reportType: null,
    allAges: createMutable<readonly AgeRange[]>([]),
    loader: player.env.createLoader(),
  };
}

/** The age ranges of the info popup. A failed answer leaves none. */
export function loadAges(state: SidebarState): void {
  state.loader.load(async (run, client) => {
    const answer = await run(client.noAuth("meta.Get", {}));
    if (answer.ok) state.allAges.set(answer.value.age_ranges);
  });
}

/**
 * Sends the report.
 * Legacy behavior: a form without a reason crashes the page, and the report runs on the player's loader, where it
 * cancels a running load (frontend/apps/crates/entry/asset/play/src/jig/sidebar/actions.rs:18-32,
 * PB-Q-asset-play-10).
 */
export function sendReport(state: SidebarState): void {
  const { player } = state;
  player.loader.load(async (run, client) => {
    const reportType = unwrapJi(state.reportType);
    const answer = await run(client.withAuth("jig.report.Create", { jig_id: player.jigId }, { reportType }));
    if (answer.ok) state.reportStatus.set("Sent");
  });
}

/** Likes the JIG, or takes the like back. The button changes at once, and back when the request fails. */
export function toggleLike(state: SidebarState): void {
  trackAction(state, "Like Click");
  const { jigLiked, jigId } = state.player;
  const liked = jigLiked.get();
  // Whether the user likes the JIG is not known yet.
  if (liked === null) return;
  state.loader.load(async (run, client) => {
    jigLiked.set(!liked);
    const answer = await run(client.withAuth(liked ? "jig.Unlike" : "jig.Like", { jig_id: jigId }));
    if (!answer.ok) jigLiked.set(liked);
  });
}

/** Tells the page around the player whether to show its close button, which would lie over the info popup. */
export function postCloseButtonShown(shown: boolean): void {
  postToPlayerPopup({ CloseButtonShown: shown });
}

/** External contract: the event and property names are read in the analytics. Nothing is sent before the JIG has loaded. */
export function trackAction(state: SidebarState, action: string): void {
  const jig = state.player.jig.get();
  if (jig === null) return;
  state.player.env.trackEvent("Jig Play Sidebar Action", { "Jig ID": jig.id, "Jig Name": jig.jigData.displayName, Action: action });
}
