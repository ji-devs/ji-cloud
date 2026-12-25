// The page of the asset player: the player of the URL and the layer for popups
// (frontend/apps/crates/entry/asset/play/src/router.rs).
//
// Consumers: pages/asset/play/start. Cases: router.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AssetPlayRoute } from "../../../contract/index";
import { emitted, routedMemo } from "../../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../../lib/routes";
import { OverlayContainer } from "../../../ui/overlay-container/overlay-container";
import { PageNotFound } from "../../../ui/page-message/page-message";
import { CoursePlayer } from "./course/course-player";
import { JigPlayer } from "./jig/jig-player";
import { withPlayersName } from "./jig/state";
import { PlaylistPlayer } from "./playlist/playlist-player";

/** The player and options of a URL; undefined for a URL that is not the asset player's. */
function playRouteOf(href: string): AssetPlayRoute | undefined {
  const route = routeFromUrl(href);
  if (typeof route !== "object" || !("Asset" in route)) return undefined;
  const asset = route.Asset;
  if (typeof asset !== "object" || !("Play" in asset)) return undefined;
  const play = asset.Play;
  if (!("Jig" in play)) return play;
  const [jigId, moduleId, options] = play.Jig;
  return { Jig: [jigId, moduleId, withPlayersName(options)] };
}

function player(route: AssetPlayRoute): JSX.Element {
  if ("Jig" in route) {
    const [jigId, moduleId, options] = route.Jig;
    return <JigPlayer jigId={jigId} moduleId={moduleId} options={options} />;
  }
  if ("Playlist" in route) {
    const [playlistId, options] = route.Playlist;
    return <PlaylistPlayer playlistId={playlistId} options={options} />;
  }
  const [courseId, unitId, options] = route.Course;
  return <CoursePlayer courseId={courseId} unitId={unitId} options={options} />;
}

export function AssetPlayRouter(): JSX.Element {
  const url = routerUrlSignal();
  // A new value for every URL, so each gets a player of its own.
  const route = routedMemo<AssetPlayRoute | undefined>(() => playRouteOf(url()));
  return (
    <main>
      <Show when={emitted(route)} keyed fallback={<PageNotFound />}>
        {(found) => player(found)}
      </Show>
      <OverlayContainer />
    </main>
  );
}
