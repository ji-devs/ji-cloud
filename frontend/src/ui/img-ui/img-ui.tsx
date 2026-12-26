// An image of the interface, by its path under ui/ on the media host (elements/src/core/images/ui.ts).
// Consumers: nearly every component.
//
// Legacy behavior: a failing hover image also switches the normal image to the fallback (ui.ts:45-51,94-95,
// PB-Q-base-43).
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { mediaUi } from "../../lib/path";
import { createMutable } from "../../lib/mutable";
import { emitted, routedEffect, routedMemo } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import { sameOrigin } from "./same-origin";
import styles from "./img-ui.module.css";

export interface ImageLoadDetail {
  width: number;
  height: number;
}

export interface ImgUiProps {
  path?: string | undefined;
  hoverPath?: string | null | undefined;
  draggable?: boolean | undefined;
  /** Shown instead when `path` fails to load (e.g. an image not yet on the CDN): a path too, or a data: URL. */
  fallbackPath?: string | null | undefined;
  onImageLoad?: ((detail: ImageLoadDetail) => void) | undefined;
  onImageError?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function ImgUi(props: ImgUiProps): JSX.Element {
  const root = hostAttrs("ImgUi", styles["host"], () => props.host);
  /** The path that did not load. */
  const failed = createMutable<string | null>(null);
  const hover = createMutable(false);
  const path = routedMemo(() => props.path ?? "");
  // Another path is tried afresh.
  routedEffect(() => path(), () => failed.setNeq(null), { defer: true });
  const src = routedMemo(() => {
    const hoverPath = props.hoverPath ?? null;
    const wanted = hover.signal() && hoverPath !== null ? hoverPath : path();
    const fallback = props.fallbackPath ?? "";
    if (failed.signal() !== path() || fallback === "") return mediaUi(wanted);
    return fallback.startsWith("data:") ? fallback : mediaUi(fallback);
  });
  const isSameOrigin = routedMemo(() => sameOrigin(src()));

  const watchHover = (element: HTMLElement): void => {
    element.addEventListener("pointerenter", () => hover.setNeq(true));
    element.addEventListener("pointerleave", () => hover.setNeq(false));
  };
  const onLoad = (event: { readonly currentTarget: HTMLImageElement }): void => {
    const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
    props.onImageLoad?.({ width, height });
  };
  const onError = (): void => {
    props.onImageError?.();
    if ((props.fallbackPath ?? "") !== "") failed.setNeq(untrack(() => props.path ?? ""));
  };

  return (
    <span {...root} ref={watchHover} data-path={props.path ?? ""}>
      <Show
        when={emitted(isSameOrigin) === true}
        fallback={
          <img data-shadow class={styles["img"]} draggable={props.draggable ?? true ? "true" : "false"} crossorigin="anonymous" src={emitted(src)} onLoad={onLoad} onError={onError} />
        }
      >
        <img data-shadow class={styles["img"]} draggable={props.draggable ?? true ? "true" : "false"} src={emitted(src)} onLoad={onLoad} onError={onError} />
      </Show>
    </span>
  );
}
