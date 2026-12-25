// One generated picture to pick, or its placeholder while it is drawn (no src).
//
// Owns: the old element image-generate-option
// (elements/src/module/_common/edit/widgets/image-search/image-generate-option.ts), and the look of the old loader-skeleton
// in it (elements/src/core/loaders/skeleton.ts). Consumer: image-generate.tsx.
// Cases: image-generate.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import type { ImageMode } from "../image-select";
import styles from "./image-generate-option.module.css";

export interface ImageGenerateOptionProps {
  mode?: ImageMode;
  src?: string;
  label?: string;
  selected?: boolean;
  host?: HostProps;
}

export function ImageGenerateOption(props: ImageGenerateOptionProps): JSX.Element {
  const root = hostAttrs("ImageGenerateOption", styles["host"], () => props.host);
  return (
    <span {...root} data-mode={props.mode ?? "image"}>
      <Show
        when={(props.src ?? "") !== ""}
        fallback={
          <span class={styles["skeleton"]}>
            <div class={styles["shimmer"]} />
          </span>
        }
      >
        <button type="button" form="" class={styles["button"]} aria-label={props.label ?? ""} aria-pressed={props.selected === true ? "true" : "false"}>
          <img class={styles["image"]} src={props.src} alt="" draggable="false" />
        </button>
      </Show>
    </span>
  );
}
