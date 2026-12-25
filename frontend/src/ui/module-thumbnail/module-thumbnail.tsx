// The screenshot of a module, which asks for a new one when the image is missing.
//
// Owns: components/src/module/_common/thumbnail. Consumers: ui/asset-card, the asset editor's sidebar, the publish page,
// the asset player's sidebar. Cases: module-thumbnail.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import type { AssetId, DraftOrLive, LiteModule } from "../../contract/index";
import { assetIdUuid } from "../../lib/asset-id";
import { isDebugLog, REMOTE_TARGET } from "../../lib/env";
import { listenForScreenshotUpdates } from "../../lib/firebase";
import { MODULE_KIND_STR } from "../../lib/module-kind";
import { routedOnSettled } from "../../lib/routed";
import { callScreenshotService } from "../../lib/screenshot";
import type { HostProps } from "../host";
import { ImgModuleScreenshot } from "../img-module-screenshot/img-module-screenshot";

/** Which placeholder shows without an image: "Module" the module's, the other two the asset's. */
export type ThumbnailFallback = "Asset" | "Module" | "Unit";

export interface ModuleThumbnailProps {
  assetId: AssetId;
  /** None for an asset without modules: only the placeholder shows. */
  module: LiteModule | undefined | null;
  fallback: ThumbnailFallback;
  draftOrLive: DraftOrLive;
  /** new_hight_res: the full size image instead of the thumbnail. */
  highRes?: boolean | undefined;
  /** render_live: loads the image again each time a new screenshot is stored. Read once. */
  live?: boolean | undefined;
  /** A named slot of the caller: host={{ "data-slot": "thumbnail" }}. */
  host?: HostProps | undefined;
}

/** A live thumbnail listens for the asset and module it was created with: give another module a new component. */
export function ModuleThumbnail(props: ModuleThumbnailProps): JSX.Element {
  // A changing number, so the same image id is requested again without the caches.
  const [version, setVersion] = createSignal(1);
  routedOnSettled(() => {
    if (props.live !== true || !props.module) return;
    return listenForScreenshotUpdates(props.assetId, props.module.id, () => setVersion((value) => value + 1));
  });
  const onImageError = () => {
    // Only a complete module has content; a screenshot of another one would show an error page.
    const module = props.module;
    if (!module) return;
    if (module.is_complete) void callScreenshotService(props.assetId, module.id, module.kind, props.draftOrLive);
    else if (isDebugLog(REMOTE_TARGET)) console.info("not complete");
  };
  return (
    <ImgModuleScreenshot
      jigId={assetIdUuid(props.assetId)}
      size={props.highRes === true ? "full" : "thumb"}
      moduleId={props.module?.id}
      moduleKind={props.module && props.fallback === "Module" ? MODULE_KIND_STR[props.module.kind] : ""}
      cacheBust={props.live === true ? version() : false}
      onImageError={onImageError}
      host={props.host}
    />
  );
}
