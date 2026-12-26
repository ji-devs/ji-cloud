// An image of the media library, by library, id and size (elements/src/core/images/ji.ts). Consumers: cards, image
// search, thumbnails, profile images.
//
// The element's own `fallbackVisible` is not a prop: every first update set it to false, so no caller could use it.
import type { JSX } from "@solidjs/web";
import { children, Show } from "solid-js";
import { imageLib, type MediaKindOptions, type MediaLibOptions, type MediaSizeOptions } from "../../lib/path";
import { createMutable } from "../../lib/mutable";
import { emitted, routedEffect, routedMemo, routedOnSettled } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi, type ImageLoadDetail } from "../img-ui/img-ui";
import { sameOrigin } from "../img-ui/same-origin";
import styles from "./img-ji.module.css";

const STR_PRO = "Pro";
const STR_MISSING_IMAGE = "[MISSING IMAGE]";

export interface ImgJiProps {
  id?: string | undefined;
  lib?: MediaLibOptions | undefined;
  size?: MediaSizeOptions | undefined;
  kind?: MediaKindOptions | undefined;
  draggable?: boolean | undefined;
  /** Truthy: every new request for the image bypasses the caches. A number (a time) forces one by changing. */
  cacheBust?: boolean | number | undefined;
  borderRadius?: string | undefined;
  /** Shows the "Pro" badge. */
  premium?: boolean | undefined;
  /** Shown instead of an image that fails to load. */
  fallback?: JSX.Element;
  onImageLoad?: ((detail: ImageLoadDetail) => void) | undefined;
  onImageError?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function ImgJi(props: ImgJiProps): JSX.Element {
  const root = hostAttrs("ImgJi", styles["host"], () => props.host);
  const fallbackVisible = createMutable(false);
  let element: HTMLElement | undefined;

  const image = routedMemo(() => ({ lib: props.lib ?? "global", size: props.size ?? "full", id: props.id ?? "", kind: props.kind ?? "png" }));
  const src = routedMemo(() => {
    const url = imageLib(image());
    return props.cacheBust === undefined || props.cacheBust === false || props.cacheBust === 0 ? url : `${url}?cb=${Date.now()}`;
  });
  const isSameOrigin = routedMemo(() => sameOrigin(src()));
  // The image is tried again when it is set again, also to the same id, and when it should be loaded anew.
  routedEffect(() => [image(), src()], () => fallbackVisible.setNeq(false), { defer: true });

  const setRadius = (radius: string): void => element?.style.setProperty("--border-radius", radius);
  routedOnSettled(() => setRadius(props.borderRadius ?? "0"));
  routedEffect(() => props.borderRadius ?? "0", (radius) => setRadius(radius), { defer: true });

  const onLoad = (event: { readonly currentTarget: HTMLImageElement }): void => {
    const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
    props.onImageLoad?.({ width, height });
  };
  const onError = (): void => {
    props.onImageError?.();
    fallbackVisible.setNeq(true);
  };
  const Fallback = (): JSX.Element => {
    const slot = children(() => props.fallback);
    return <Show when={slot.toArray().length > 0} fallback={<div>{STR_MISSING_IMAGE}</div>}>{slot()}</Show>;
  };

  return (
    <span {...root} ref={(host) => { element = host; }} data-image-id={props.id ?? ""}>
      {/* The white space at the edges of the old template (elements/src/core/images/ji.ts:160-172). */}
      {" "}
      <Show when={props.premium === true}>
        <span class={styles["premium"]}>
          <ImgUi path="icons/pro-icon-small.svg" onImageLoad={props.onImageLoad} onImageError={props.onImageError} host={{ class: styles["premiumIcon"] }} />
          <span class={styles["premiumLabel"]}>{STR_PRO}</span>
        </span>
      </Show>
      <Show when={!fallbackVisible.signal()} fallback={<Fallback />}>
        <Show
          when={emitted(isSameOrigin) === true}
          fallback={
            <img data-shadow class={styles["img"]} draggable={props.draggable ?? true ? "true" : "false"} crossorigin="anonymous" src={emitted(src)} onLoad={onLoad} onError={onError} />
          }
        >
          <img data-shadow class={styles["img"]} draggable={props.draggable ?? true ? "true" : "false"} src={emitted(src)} onLoad={onLoad} onError={onError} />
        </Show>
      </Show>
      {" "}
    </span>
  );
}
