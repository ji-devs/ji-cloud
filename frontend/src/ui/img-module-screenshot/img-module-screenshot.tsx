// The screenshot of one module of an asset, with a placeholder while it does not exist
// (elements/src/core/images/composed/module-screenshot.ts). Consumer: ui/module-thumbnail.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { MediaSizeOptions } from "../../lib/path";
import { routedMemo, emitted } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import { ImgJi } from "../img-ji/img-ji";
import { ImgUi, type ImageLoadDetail } from "../img-ui/img-ui";
import styles from "./img-module-screenshot.module.css";

export interface ImgModuleScreenshotProps {
  jigId?: string | undefined;
  /** Empty or absent: the placeholder. With cacheBust, setting the same id again loads the image again. */
  moduleId?: string | undefined;
  size?: MediaSizeOptions | undefined;
  /** The module kind's kebab-case id; empty: the placeholder of the asset instead of the module's. */
  moduleKind?: string | undefined;
  cacheBust?: boolean | number | undefined;
  onImageLoad?: ((detail: ImageLoadDetail) => void) | undefined;
  /** The screenshot, or then its placeholder, failed to load. */
  onImageError?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function ImgModuleScreenshot(props: ImgModuleScreenshotProps): JSX.Element {
  const root = hostAttrs("ImgModuleScreenshot", styles["host"], () => props.host);
  const moduleId = routedMemo(() => props.moduleId ?? "");
  // The same id set again changes nothing for ImgJi, so a shown placeholder stays (module-screenshot.ts:50-61)...
  const imageId = routedMemo(() => `${props.jigId ?? ""}/${moduleId()}`);
  // ...except that with cacheBust every write of a property counts, so a shown screenshot loads again.
  const writes = routedMemo(() => [props.moduleId, props.jigId, props.moduleKind, props.size]);
  const cacheBust = routedMemo<number | false>((count) => {
    writes();
    return (props.cacheBust ?? false) === false ? false : Number(count ?? 0) + 1;
  });
  const placeholder = (): JSX.Element => (
    <ImgUi
      path={(props.moduleKind ?? "") === "" ? "jig/thumb-placeholder.svg" : "module/_common/thumb-placeholder.svg"}
      onImageLoad={props.onImageLoad}
      onImageError={props.onImageError}
      host={{ class: styles["image"], "data-slot": "fallback" }}
    />
  );
  return (
    <span {...root}>
      <Show when={(emitted(moduleId) ?? "") !== ""} fallback={placeholder()}>
        <ImgJi
          lib="screenshot"
          id={emitted(imageId)}
          size={props.size ?? "thumb"}
          draggable={false}
          cacheBust={emitted(cacheBust)}
          onImageLoad={props.onImageLoad}
          onImageError={props.onImageError}
          fallback={placeholder()}
          host={{ class: styles["image"] }}
        />
      </Show>
    </span>
  );
}
