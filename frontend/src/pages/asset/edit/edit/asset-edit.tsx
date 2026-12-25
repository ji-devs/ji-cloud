// The editor of one asset: the sidebar, the page of the route, the onboarding video and the preview
// (frontend/apps/crates/entry/asset/edit/src/edit/dom.rs). Consumer: ../router.tsx.
//
// Every type of asset has the same frame; a resource has no sidebar, and its landing page is the publish page.
// Cases: asset-edit.test.tsx, assets.test.ts.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { AssetEditRoute, RouteAssetId } from "../../../../contract/index";
import { routeAssetIdToAssetId } from "../../../../lib/asset-id";
import { useIframeListener } from "../../../../lib/iframe";
import { onWindow } from "../../../../lib/listen";
import { emitted, routedMemo, routedOnSettled } from "../../../../lib/routed";
import { ModalVideo } from "../../../../ui/modal-video/modal-video";
import { OverlayHandle } from "../../../../ui/overlay/overlay-handle";
import { closeOnboardingForGood, loadData, onAssetEditorMessage, onBrowserStep } from "./actions";
import { EditMain } from "./edit-main";
import { EditPage } from "./edit-page";
import { PreviewPopup } from "./preview-popup";
import { Sidebar } from "./sidebar/sidebar";
import { createAssetEditState, jigEditRoute } from "./state";

const STR_YT_VIDEO_ID = "x4FYtTpQAt0";

export interface AssetEditProps {
  /** Read once: another asset mounts a new editor. */
  readonly assetId: RouteAssetId;
  /** The route the page opens on; read once. */
  readonly route: AssetEditRoute;
}

export function AssetEdit(props: AssetEditProps): JSX.Element {
  const editor = createAssetEditState(routeAssetIdToAssetId(props.assetId), props.route);
  // A load that fails is a crash of the page, which the page's backstop shows.
  routedOnSettled(() => void loadData(editor));
  useIframeListener("asset-editor", () => editor.moduleFrame, (message) => onAssetEditorMessage(editor, message));
  onWindow("popstate", () => onBrowserStep(editor));
  const showsOnboarding = (): AssetEditRoute | undefined => {
    const route = editor.route.signal();
    const page = jigEditRoute(route);
    // Not over the AI Creator and the Assess & Review views.
    return editor.showOnboarding.signal() && page !== "AiCreator" && page !== "QuestionBank" && page !== "AssessReview" ? route : undefined;
  };
  // An unfinished build replaces the JIG's modules when it is done, so nothing else can be edited until then.
  // Legacy behavior: a route that is set again changes nothing, so "Change look" from the settings page itself does not open
  // the theme picker (entry/asset/edit/src/edit/dom.rs:51-61, PB-T117-change-look-on-settings).
  const shownRoute = routedMemo<AssetEditRoute>(
    () => {
      const route = editor.route.signal();
      return editor.aiUnfinished.signal() && "Jig" in route ? { Jig: [route.Jig[0], "AiCreator"] } : route;
    },
    { equals: (before, after) => JSON.stringify(before) === JSON.stringify(after) },
  );
  return (
    <span>
      <EditPage
        sidebar={
          <Show when={editor.asset.kind !== "resource"}>
            <Sidebar editor={editor} />
          </Show>
        }
        main={
          <Show when={emitted(shownRoute)} keyed>
            {(route) => <EditMain editor={editor} route={route} />}
          </Show>
        }
      />
      {/* Every route builds the video again. */}
      <Show when={showsOnboarding()} keyed>
        {(_route) => (
          <OverlayHandle>
            <ModalVideo
              videoId={STR_YT_VIDEO_ID}
              host={{ "data-testid": "jigEditor.introVideo" }}
              onClose={() => closeOnboardingForGood(editor)}
            />
          </OverlayHandle>
        )}
      </Show>
      <Show when={editor.playJig.signal()} keyed>
        {(options) => <PreviewPopup editor={editor} options={options} />}
      </Show>
    </span>
  );
}
