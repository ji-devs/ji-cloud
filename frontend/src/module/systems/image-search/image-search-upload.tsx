// The upload control of the image search: a label that opens the file chooser.
//
// Owns: the old element image-search-upload
// (elements/src/module/_common/edit/widgets/image-search/image-search-upload.ts). Consumer: image-search.tsx.
// Cases: image-search.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import styles from "./image-search-upload.module.css";

export interface ImageSearchUploadProps {
  label?: string;
  onFile?: (file: File) => void;
  host?: HostProps;
}

export function ImageSearchUpload(props: ImageSearchUploadProps): JSX.Element {
  const onInput = (event: InputEvent & { currentTarget: HTMLInputElement }): void => {
    const file = event.currentTarget.files?.[0];
    if (file === undefined) return;
    // So that the same file can be chosen again.
    event.currentTarget.value = "";
    props.onFile?.(file);
  };
  const root = hostAttrs("ImageSearchUpload", undefined, () => props.host);
  return (
    <span {...root}>
      <label class={styles["label"]} data-testid="imageSearch.upload">
        <ImgUi path="module/_common/edit/widgets/sidebar/image-select/upload-icon.svg" />
        <span>{props.label ?? ""}</span>
        <input class={styles["input"]} onInput={onInput} type="file" accept="image/*" form="" data-shadow="" data-testid="imageSearch.uploadInput" />
      </label>
    </span>
  );
}
