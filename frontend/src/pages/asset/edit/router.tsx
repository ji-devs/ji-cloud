// The asset/edit bundle's pages by URL: the galleries, the editors, the studio and the AI creator
// (frontend/apps/crates/entry/asset/edit/src/router.rs).
// Consumers: entries/asset/edit. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Match, Switch } from "solid-js";
import type { AiCreatorJobId, AssetEditRoute, AssetType, Route, RouteAssetId } from "../../../contract/index";
import { panic, unwrapSome } from "../../../lib/crash";
import { useFirebaseScreenshots } from "../../../lib/firebase-sdk";
import { init } from "../../../lib/init";
import { emitted, routedMemo } from "../../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../../lib/routes";
import { CrashBoundary } from "../../../ui/crash-boundary";
import { loadFontAwesome } from "../../../ui/fa-icon/fa-icon";
import { OverlayContainer } from "../../../ui/overlay-container/overlay-container";
import { OldBuildLink } from "./edit/ai-panel/old-build-link";
import { StartPage } from "./edit/ai-panel/start-page";
import { AssetEdit } from "./edit/asset-edit";
import { Gallery } from "./gallery/gallery";
import { Studio } from "./studio/studio";

interface View {
  readonly gallery?: { readonly assetType: AssetType };
  readonly studio?: true;
  readonly aiCreator?: { readonly debug: boolean };
  readonly oldBuild?: { readonly jobId: AiCreatorJobId };
  readonly edit?: { readonly assetId: RouteAssetId; readonly route: AssetEditRoute };
}

function routeAssetId(route: AssetEditRoute): RouteAssetId {
  if ("Jig" in route) return { JigId: route.Jig[0] };
  if ("Resource" in route) return { ResourceId: route.Resource[0] };
  if ("Playlist" in route) return { PlaylistId: route.Playlist[0] };
  return { CourseId: route.Course[0] };
}

/** The page of a route, always a new object; one without members is an empty page. */
function viewOf(route: Route): View {
  if (typeof route !== "object" || !("Asset" in route)) return {};
  const asset = route.Asset;
  switch (asset) {
    case "JigGallery":
      return { gallery: { assetType: "jig" } };
    case "ResourceGallery":
      return { gallery: { assetType: "resource" } };
    case "PlaylistGallery":
      return { gallery: { assetType: "playlist" } };
    case "CourseGallery":
      return { gallery: { assetType: "course" } };
    case "Studio":
      return { studio: true };
  }
  if ("Edit" in asset) return { edit: { assetId: routeAssetId(asset.Edit), route: asset.Edit } };
  if ("AiCreator" in asset) {
    const page = asset.AiCreator;
    return typeof page === "object" ? { oldBuild: { jobId: page.Job } } : { aiCreator: { debug: page === "Debug" } };
  }
  return panic("not implemented");
}

export function AssetEditRouter(): JSX.Element {
  const url = routerUrlSignal();
  // Legacy behavior: every URL change mounts the page again, also from one page of an editor to the next
  // (router.rs:23-66, PB-Q-asset-edit-15).
  const view = routedMemo(() => viewOf(routeFromUrl(url())));
  return (
    <main>
      <Switch>
        <Match when={emitted(view)?.gallery} keyed>
          {(gallery) => <Gallery assetType={gallery.assetType} />}
        </Match>
        <Match when={emitted(view)?.studio}>
          <Studio />
        </Match>
        <Match when={emitted(view)?.aiCreator} keyed>
          {(start) => <StartPage debug={start.debug} />}
        </Match>
        <Match when={emitted(view)?.oldBuild} keyed>
          {(build) => <OldBuildLink jobId={build.jobId} />}
        </Match>
        <Match when={emitted(view)?.edit} keyed>
          {(edit) => <AssetEdit assetId={edit.assetId} route={edit.route} />}
        </Match>
      </Switch>
      <OverlayContainer />
    </main>
  );
}

/** The bundle's start (lib.rs main_js): #root stays empty until the user is known. */
export async function startAssetEdit(): Promise<void> {
  loadFontAwesome();
  useFirebaseScreenshots();
  await init();
  render(
    () => (
      <CrashBoundary>
        <AssetEditRouter />
      </CrashBoundary>
    ),
    unwrapSome(document.getElementById("root")),
  );
}
