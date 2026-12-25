// One image style or web image type in the filters of the image search, checked while it is selected.
//
// Owns: the old element image-search-style-option
// (elements/src/module/_common/edit/widgets/image-search/image-search-style-option.ts). Consumer: image-search.tsx.
// Cases: image-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { elementProperty } from "../../../ui/element-property";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./image-search-style-option.module.css";

export interface ImageSearchStyleOptionProps {
  selected?: boolean;
  label?: string;
  onToggle?: (detail: { value: boolean }) => void;
  host?: HostProps;
}

export function ImageSearchStyleOption(props: ImageSearchStyleOptionProps): JSX.Element {
  // A click flips the option by itself; the caller's value wins when it is set again.
  const selected = elementProperty(() => props.selected ?? false);
  const toggle = (): void => {
    const value = !selected.get();
    selected.set(value);
    props.onToggle?.({ value });
  };
  const root = hostAttrs("ImageSearchStyleOption", undefined, () => props.host);
  return (
    <span {...root}>
      <div class={styles["wrapper"]} onClick={toggle}>
        <span class={styles["text"]}>{props.label ?? ""}</span>
        <Show when={selected.signal()}>
          <ImgUi path="module/_common/edit/widgets/sidebar/image-select/filter-option-check.svg" />
        </Show>
      </div>
    </span>
  );
}
