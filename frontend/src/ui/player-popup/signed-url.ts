// The address of the player a popup shows.
//
// Owns: load_signed_url, draft_iframe_url (components/src/player_popup/state.rs:119-219) and iframe_signed_url
// (dom.rs:73-91). Consumers: ui/player-popup. Cases: player-popup.test.tsx.
import type { AssetId, Client, CourseUnitId, ModuleId, RouteTextDirection, TextDirection } from "../../contract/index";
import { isDraft, type AssetPlayerOptions } from "../../lib/asset";
import type { Run } from "../../lib/async-loader";
import { panic } from "../../lib/crash";
import { spaIframe, type RemoteTarget } from "../../lib/env";
import { routeToString } from "../../lib/routes";
import { toastOnErr } from "../toasts/toasts";

export interface PopupTarget {
  assetId: AssetId;
  moduleId: ModuleId | undefined;
  unitId: CourseUnitId | undefined;
  options: AssetPlayerOptions;
}

const WIRE_DIRECTION: { readonly [key in RouteTextDirection]: TextDirection } = { LeftToRight: "ltr", RightToLeft: "rtl" };

/**
 * The draft player on this frontend's iframe origin, or the live player's signed URL from the API. Undefined after an API error, which
 * shows as a toast.
 * Legacy behavior: components/src/player_popup/state.rs:119-160 (PB-Q-asset-play-35): for a live asset only a JIG's
 * direction, scoring and is_student count; the signed URL carries none of the other options.
 */
export async function loadPlayerUrl(target: PopupTarget, remote: RemoteTarget, client: Pick<Client, "noAuth">, run: Run): Promise<string | undefined> {
  const { assetId, options } = target;
  if (isDraft(options)) return spaIframe(remote, draftPlayerRoute(target));
  if ("jigId" in assetId && "Jig" in options) {
    const { direction, scoring, is_student: isStudent } = options.Jig;
    const request = { direction: direction === null ? null : WIRE_DIRECTION[direction], scoring };
    const answer = toastOnErr(await run(client.noAuth("jig.ShareUrl", { jig_id: assetId.jigId }, request)));
    if (!answer.ok) return undefined;
    return isStudent ? answer.value.studentShareUrl : answer.value.shareUrl;
  }
  if ("playlistId" in assetId && "Playlist" in options) {
    const answer = toastOnErr(await run(client.noAuth("playlist.ShareUrl", { playlist_id: assetId.playlistId }, {})));
    return answer.ok ? answer.value.shareUrl : undefined;
  }
  if ("courseId" in assetId && "Course" in options) {
    const answer = toastOnErr(await run(client.noAuth("course.ShareUrl", { course_id: assetId.courseId }, {})));
    return answer.ok ? answer.value.shareUrl : undefined;
  }
  return panic("Invalid asset id/module id/player_options combinations");
}

// Legacy behavior: utils/src/routes.rs:840-848,1186-1192 (PB-Q-asset-play-07): the route of a course unit is one the
// player's own router does not accept.
function draftPlayerRoute({ assetId, moduleId, unitId, options }: PopupTarget): string {
  if ("jigId" in assetId && "Jig" in options) return routeToString({ Asset: { Play: { Jig: [assetId.jigId, moduleId ?? null, options.Jig] } } });
  if ("playlistId" in assetId && "Playlist" in options) return routeToString({ Asset: { Play: { Playlist: [assetId.playlistId, options.Playlist] } } });
  if ("courseId" in assetId && "Course" in options) return routeToString({ Asset: { Play: { Course: [assetId.courseId, unitId ?? null, options.Course] } } });
  return panic("Invalid asset id/module id/player_options combinations");
}

/**
 * The API signs a URL with its own pages origin, also when this frontend is served from elsewhere (local dev against
 * the sandbox API). The signature covers only the path and query, so those are kept and served from this frontend's
 * iframe origin. A URL without a scheme stays as it is.
 */
export function iframeSignedUrl(signedUrl: string, target: RemoteTarget): string {
  const scheme = signedUrl.indexOf("://");
  if (scheme === -1) return signedUrl;
  const path = signedUrl.indexOf("/", scheme + 3);
  return path === -1 ? signedUrl : spaIframe(target, signedUrl.slice(path));
}
