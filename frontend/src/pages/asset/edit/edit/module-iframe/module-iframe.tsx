// A module's editor in a frame (frontend/apps/crates/entry/asset/edit/src/edit/module_iframe/{dom,state,actions}.rs).
//
// Owns: finding out the module's kind, which its editor's URL needs. The frame's messages go to the top window and are
// read by ../asset-edit.tsx and ../sidebar/sidebar.tsx. Consumer: ../edit-main.tsx. Cases: module-iframe.test.tsx.
import type { JSX } from "@solidjs/web";
import { bodyToBodyByKind, type AssetId, type ModuleId, type ModuleKind } from "../../../../../contract/index";
import { assetIdToRouteAssetId, assetIdType } from "../../../../../lib/asset-id";
import type { AsyncLoader } from "../../../../../lib/async-loader";
import { REMOTE_TARGET, spaIframe } from "../../../../../lib/env";
import { createMutable } from "../../../../../lib/mutable";
import { routedOnSettled } from "../../../../../lib/routed";
import { routeToString } from "../../../../../lib/routes";
import { error } from "../../../../../ui/toasts/toasts";

const STR_NOT_OPENED = "This activity could not be opened. Please reload the page.";

export interface ModuleIframeProps {
  /** All read once: another module is another frame. */
  readonly assetId: AssetId;
  readonly moduleId: ModuleId;
  readonly createLoader: () => AsyncLoader;
  /** Gets the frame's element. */
  readonly onFrame?: (frame: HTMLIFrameElement) => void;
}

export function ModuleIframe(props: ModuleIframeProps): JSX.Element {
  const { assetId, moduleId, onFrame } = props;
  const kind = createMutable<ModuleKind | null>(null);
  const loader = props.createLoader();
  loader.load(async (run, client) => {
    const response = await run(client.withAuth("module.GetDraft", { asset_type: assetIdType(assetId), module_id: moduleId }));
    if (response.ok) kind.set(bodyToBodyByKind(response.value.module.body).kind);
    else error(STR_NOT_OPENED);
  });
  let frame: HTMLIFrameElement | undefined;
  // Legacy behavior: the empty URL is set once the frame is in the page (entry/asset/edit/src/edit/module_iframe/dom.rs:22,
  // PB-T070-edit-frame-back). That loads an empty document, so the module's URL is a second entry in the browser's
  // history: the first Back empties the frame, the next one leaves the module.
  routedOnSettled(() => {
    if (kind.get() === null) frame?.setAttribute("src", "");
  });
  const src = (): string | undefined => {
    const moduleKind = kind.signal();
    if (moduleKind === null) return undefined;
    return spaIframe(REMOTE_TARGET, routeToString({ Module: { Edit: [moduleKind, assetIdToRouteAssetId(assetId), moduleId] } }));
  };
  return (
    <iframe
      ref={(element) => {
        frame = element;
        onFrame?.(element);
      }}
      data-slot="main"
      allow="autoplay; fullscreen"
      style={{ width: "100%", height: "100%", "border-style": "none" }}
      src={src()}
    />
  );
}
