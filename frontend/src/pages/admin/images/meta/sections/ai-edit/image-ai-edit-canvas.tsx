// The current version of the picture, large, on a checkerboard so that transparency shows
// (elements/src/entry/admin/images/meta/sections/ai-edit-canvas.ts). While the assistant works the picture is dimmed under a
// light sweep and a pill with what is being done. Consumer: ai-edit.tsx. The element's width and height were read by
// nothing and are no props.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./image-ai-edit-canvas.module.css";
import { Working } from "./working";

const STR_WORKING = "Working";

export interface ImageAiEditCanvasProps {
  /** Empty: no picture. */
  src: string;
  label: string;
  busy: boolean;
  /** What is being done, e.g. "Generating the new image". */
  busyLabel: string;
  onImageError: (picture: EventTarget) => void;
  host?: HostProps | undefined;
}

export function ImageAiEditCanvas(props: ImageAiEditCanvasProps): JSX.Element {
  const root = hostAttrs("ImageAiEditCanvas", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={[styles["frame"], { [styles["busy"] ?? ""]: props.busy }]}>
        <Show when={props.src !== ""}>
          <img data-shadow class={styles["picture"]} src={props.src} draggable="false" onError={({ currentTarget }) => props.onImageError(currentTarget)} />
        </Show>
        <Show when={props.busy}>
          <div class={styles["overlay"]} role="status">
            <div class={styles["sweep"]} />
            <div class={styles["pill"]}>
              <Working isLarge><span>{props.busyLabel || STR_WORKING}</span></Working>
            </div>
          </div>
        </Show>
      </div>
      <Show when={props.label !== ""}>
        <div class={styles["label"]}>{props.label}</div>
      </Show>
    </span>
  );
}
