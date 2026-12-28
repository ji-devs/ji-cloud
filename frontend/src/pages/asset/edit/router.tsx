// The asset/edit bundle's pages by URL: the galleries, the editors, the studio and the AI creator
// (frontend/apps/crates/entry/asset/edit/src/router.rs).
// Consumers: entries/asset/edit. Cases: router.test.tsx.
import { render, type JSX } from "@solidjs/web";
import { Match, Show, Switch } from "solid-js";
import type { AiCreatorJobId, AssetEditRoute, AssetType, Route, RouteAssetId } from "../../../contract/index";
import { panic, unwrapSome } from "../../../lib/crash";
import { useFirebaseScreenshots } from "../../../lib/firebase-sdk";
import { init } from "../../../lib/init";
import { onWindowCapture } from "../../../lib/listen";
import { emitted, routedMemo } from "../../../lib/routed";
import { routeFromUrl, routerUrlSignal } from "../../../lib/routes";
import { isFeatureVisible, isVisibilityKnown } from "../../../lib/visibility";
import { CrashBoundary } from "../../../ui/crash-boundary";
import { loadFontAwesome } from "../../../ui/fa-icon/fa-icon";
import { OverlayContainer } from "../../../ui/overlay-container/overlay-container";
import { PageNotFound } from "../../../ui/page-message/page-message";
import { PageHeader } from "../../../ui/page-header/page-header";
import { OldBuildLink } from "./edit/ai-panel/old-build-link";
import { StartPage } from "./edit/ai-panel/start-page";
import { AssetEdit } from "./edit/asset-edit";
import { hasUnsavedBank } from "./edit/assess-review/question-bank";
import { editedAsset } from "./edit/state";
import { Gallery } from "./gallery/gallery";
import type { VisibleAssets } from "./gallery/state";
import { Studio } from "./studio/studio";

interface View {
  readonly notFound?: true;
  readonly gallery?: { readonly assetType: AssetType; readonly visibleAssets?: VisibleAssets };
  readonly studio?: true;
  readonly aiCreator?: { readonly debug: boolean };
  readonly oldBuild?: { readonly jobId: AiCreatorJobId };
  readonly edit?: { readonly assetId: RouteAssetId; readonly route: AssetEditRoute };
}

/** The page of a route, always a new object. */
function viewOf(route: Route): View {
  if (typeof route !== "object" || !("Asset" in route)) return { notFound: true };
  const asset = route.Asset;
  switch (asset) {
    case "JigGallery":
      return { gallery: { assetType: "jig" } };
    case "AiGallery":
      return { gallery: { assetType: "jig", visibleAssets: "AiCreations" } };
    case "ResourceGallery":
      return { gallery: { assetType: "resource" } };
    case "PlaylistGallery":
      return { gallery: { assetType: "playlist" } };
    case "CourseGallery":
      return { gallery: { assetType: "course" } };
    case "Studio":
      return { studio: true };
  }
  if ("Edit" in asset) return { edit: { assetId: editedAsset(asset.Edit), route: asset.Edit } };
  if ("AiCreator" in asset) {
    const page = asset.AiCreator;
    return typeof page === "object" ? { oldBuild: { jobId: page.Job } } : { aiCreator: { debug: page === "Debug" } };
  }
  return panic("not implemented");
}

function NotFound(): JSX.Element {
  return (
    <>
      <PageHeader />
      <PageNotFound />
    </>
  );
}

export function AssetEditRouter(): JSX.Element {
  const url = routerUrlSignal();
  // Every URL change mounts the page again, but for a step to another page of the open editor, which follows it itself.
  const view = routedMemo<View>((before) => {
    const next = viewOf(routeFromUrl(url()));
    const isSameEditor = before?.edit !== undefined && JSON.stringify(before.edit.assetId) === JSON.stringify(next.edit?.assetId);
    return isSameEditor ? before : next;
  });
  // The questions that a teacher left unsaved are still there on every page here, but not after a reload.
  onWindowCapture(
    "beforeunload",
    (event) => {
      if (hasUnsavedBank()) event.preventDefault();
    },
    { passive: false },
  );
  return (
    <main>
      <Switch>
        <Match when={emitted(view)?.gallery} keyed>
          {(gallery) => <Gallery assetType={gallery.assetType} visibleAssets={gallery.visibleAssets} />}
        </Match>
        <Match when={emitted(view)?.studio}>
          <Studio />
        </Match>
        <Match when={emitted(view)?.aiCreator} keyed>
          {(start) => (
            <Show when={isFeatureVisible("aiCreator")} fallback={<Show when={isVisibilityKnown()}><NotFound /></Show>}>
              <StartPage debug={start.debug} />
            </Show>
          )}
        </Match>
        <Match when={emitted(view)?.oldBuild} keyed>
          {(build) => <OldBuildLink jobId={build.jobId} />}
        </Match>
        <Match when={emitted(view)?.edit} keyed>
          {(edit) => <AssetEdit assetId={edit.assetId} route={edit.route} />}
        </Match>
        <Match when={emitted(view)?.notFound}>
          <NotFound />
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
