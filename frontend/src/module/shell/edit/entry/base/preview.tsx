// The sections of the preview step: the step bar, the activity in a player, and the page after "Done".
//
// Owns: components/src/module/_common/edit/entry/base/dom/preview.rs and elements/src/module/_common/edit/preview-header.ts.
// A JIG's module plays in the player popup; "Done" opens the post-preview page. Any other asset's module plays in a
// frame that gets the data of the editor, and "Done" goes to the publish page.
// Consumers: entry.tsx. Cases: entry.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { defaultJigPlayerOptions } from "../../../../../lib/asset";
import { assetIdToRouteAssetId } from "../../../../../lib/asset-id";
import { panic, rethrowIfCrash } from "../../../../../lib/crash";
import { spaIframe } from "../../../../../lib/env";
import { onCapture, onWindowCapture } from "../../../../../lib/listen";
import { readIframeMessage } from "../../../../../lib/iframe";
import { createMutable } from "../../../../../lib/mutable";
import { routeToString } from "../../../../../lib/routes";
import { SETTINGS } from "../../../../../lib/settings";
import { ButtonRect } from "../../../../../ui/button-rect/button-rect";
import { hostAttrs } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import { OverlayHandle } from "../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipInfo } from "../../../../../ui/overlay-tooltip-info/overlay-tooltip-info";
import { PlayerPopup } from "../../../../../ui/player-popup/player-popup";
import { PostPreview } from "../../jig/post-preview/post-preview";
import { createPostPreview } from "../../jig/post-preview/state";
import { logInfo } from "../../log";
import { STR_DONE, STR_PREVIEW_AGAIN } from "../strings";
import type { BaseExt } from "../strategy";
import { navigateToPublish } from "./actions";
import { Nav } from "./nav/nav";
import { PreviewBody } from "./preview-body";
import styles from "./preview.module.css";
import { rawDataMessage } from "./raw-data-message";
import type { AppBase } from "./state";

const STR_TOOLTIP = "To make changes, click back to any step";

const DONE_ICON = "core/buttons/rect/arrow-right-yellow.svg";

export type PreviewSection = "main" | "header" | "overlay";

export interface PreviewProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  /** Read once. */
  readonly state: AppBase<RawData, Mode, Step, Base>;
  /** Read once: the area of the page to render. */
  readonly section: PreviewSection;
}

export function Preview<RawData, Mode, Step, Base extends BaseExt<Step>>(props: PreviewProps<RawData, Mode, Step, Base>): JSX.Element {
  const { state, section } = untrack(() => ({ state: props.state, section: props.section }));
  switch (section) {
    case "header":
      return <PreviewHeader state={state} />;
    case "main":
      return "jig" in state.asset ? <JigMain state={state} /> : <OtherMain state={state} />;
    case "overlay":
      return (
        <span data-slot="overlay">
          <Show when={state.jigIsPostPreview.signal()}>
            <PostPreviewPage state={state} />
          </Show>
        </span>
      );
  }
}

interface SectionProps<RawData, Mode, Step, Base extends BaseExt<Step>> {
  readonly state: AppBase<RawData, Mode, Step, Base>;
}

/** Legacy behavior: elements/src/module/_common/edit/preview-header.ts:71 (PB-Q-base-33): its "Click to continue" tooltip is never shown. */
function PreviewHeader<RawData, Mode, Step, Base extends BaseExt<Step>>(props: SectionProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  let target: HTMLSpanElement | undefined;
  const root = hostAttrs("ModulePreviewHeader", styles["host"], () => ({ "data-slot": "header" }));
  return (
    <span {...root}>
      <section class={styles["section"]}>
        <div class={styles["nav"]}>
          <Nav state={state} />
        </div>
        <div class={styles["btn"]}>
          <Show when={!("jig" in state.asset)}>
            <ButtonRect color="red" kind="filled" size="regular" host={{ "data-slot": "btn", ref: onCapture("click", navigateToPublish) }}>
              {STR_DONE}
              <ImgUi path={DONE_ICON} />
            </ButtonRect>
          </Show>
        </div>
      </section>
      {/* Legacy behavior: elements/src/module/_common/edit/preview-header.ts:78-84 (PB-T070-shell-preview-tooltip-corner): the header has no slot for the tooltip's target, so
          it has no box and the tooltip stands at the top left of the page. */}
      <span class={styles["unslotted"]}>
        <span ref={target}>
          <OverlayHandle>
            <OverlayTooltipInfo
              marginX={0}
              marginY={120}
              target={() => target}
              targetAnchor="br"
              contentAnchor="oppositeV"
              body={STR_TOOLTIP}
              closeable
              strategy="track"
            />
          </OverlayHandle>
        </span>
      </span>
    </span>
  );
}

function JigMain<RawData, Mode, Step, Base extends BaseExt<Step>>(props: SectionProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  const previewOpen = createMutable(true);
  return (
    <PreviewBody
      host={{ "data-slot": "main" }}
      actions={
        <>
          <ButtonRect color="red" kind="text" host={{ "data-slot": "actions", ref: onCapture("click", () => previewOpen.setNeq(true)) }}>
            {STR_PREVIEW_AGAIN}
          </ButtonRect>
          <ButtonRect color="red" kind="filled" size="regular" host={{ "data-slot": "actions", ref: onCapture("click", () => state.jigIsPostPreview.set(true)) }}>
            {STR_DONE}
            <ImgUi path={DONE_ICON} />
          </ButtonRect>
        </>
      }
      popup={
        <Show when={previewOpen.signal()}>
          <PlayerPopup
            assetId={state.base.getAssetId()}
            moduleId={state.base.getModuleId()}
            playerOptions={{ Jig: defaultJigPlayerOptions("Draft") }}
            onClose={() => previewOpen.setNeq(false)}
            host={{ "data-slot": "popup" }}
          />
        </Show>
      }
    />
  );
}

function OtherMain<RawData, Mode, Step, Base extends BaseExt<Step>>(props: SectionProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  let frame!: HTMLIFrameElement;
  const route = routeToString({ Module: { Play: [state.body.kind, assetIdToRouteAssetId(state.base.getAssetId()), state.base.getModuleId()] } });
  const url = `${spaIframe(SETTINGS.remoteTarget, route)}?iframe_data=true&draft_or_live=draft`;
  // Legacy behavior: components/src/module/_common/edit/entry/base/dom/preview.rs:231-247 (PB-Q-base-09): every message whose data is an
  // object counts as the frame's "ready", so the data is sent again for each.
  onWindowCapture("message", (event) => {
    if (readIframeMessage("editor-preview-ready", event) === undefined) {
      logInfo("hmmm got other iframe message...");
      return;
    }
    const message = rawDataMessage(state.history.getCurrent(), state.rawFields);
    const frameWindow = frame.contentWindow;
    if (frameWindow === null) {
      logInfo("unable to get window for sending iframe msg!");
      return;
    }
    try {
      frameWindow.postMessage(message, url);
    } catch (error) {
      rethrowIfCrash(error);
      // `let _ = window.post_message(..)`: a failed answer is dropped.
    }
  });
  return (
    <iframe ref={frame} data-slot="main" allow="autoplay; fullscreen" src={url} style={{ width: "100%", height: "100%", "border-style": "none" }} />
  );
}

function PostPreviewPage<RawData, Mode, Step, Base extends BaseExt<Step>>(props: SectionProps<RawData, Mode, Step, Base>): JSX.Element {
  const state = untrack(() => props.state);
  const assetId = state.base.getAssetId();
  // Only JIGs have this page: AssetId::unwrap_jig.
  const jigId = "jigId" in assetId ? assetId.jigId : panic("explicit panic");
  return <PostPreview body={state.body} rawData={state.history.getCurrent()} prints={state.prints} state={createPostPreview(state.body.kind, jigId, state.base.getModuleId())} />;
}
