// One style or shape to choose in "Generate with AI"; a shape has its outline above the label.
//
// Owns: the old element image-generate-chip
// (elements/src/module/_common/edit/widgets/image-search/image-generate-chip.ts). Consumer: image-generate.tsx.
// Cases: image-generate.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./image-generate-chip.module.css";

export type ChipShape = "square" | "wide" | "tall";

export interface ImageGenerateChipProps {
  label?: string;
  shape?: ChipShape;
  selected?: boolean;
  host?: HostProps;
}

export function ImageGenerateChip(props: ImageGenerateChipProps): JSX.Element {
  const root = hostAttrs("ImageGenerateChip", undefined, () => props.host);
  return (
    <span {...root}>
      <button type="button" form="" class={[styles["button"], { [styles["withShape"] ?? ""]: props.shape !== undefined }]} aria-pressed={props.selected === true ? "true" : "false"}>
        <Show when={props.shape}>{(shape) => <span class={[styles["shape"], styles[shape()]]} />}</Show>
        <span>{props.label ?? ""}</span>
      </button>
    </span>
  );
}
