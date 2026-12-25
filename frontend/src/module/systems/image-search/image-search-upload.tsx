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
  // Legacy behavior: the input keeps its value, so choosing the same file again uploads nothing
  // (frontend/elements/src/module/_common/edit/widgets/image-search/image-search-upload.ts:28-38,
  // PB-T070-image-upload-same-file).
  const onInput = (event: InputEvent & { currentTarget: HTMLInputElement }): void => {
    const file = event.currentTarget.files?.[0];
    if (file === undefined) return;
    console.log(file);
    props.onFile?.(file);
  };
  const root = hostAttrs("ImageSearchUpload", undefined, () => props.host);
  return (
    <span {...root}>
      <label class={styles["label"]} data-testid="imageSearch.upload">
        <ImgUi path="module/_common/edit/widgets/sidebar/image-select/upload-icon.svg" />
        <span>{props.label ?? ""}</span>
        <input class={styles["input"]} onInput={onInput} type="file" form="" data-shadow="" data-testid="imageSearch.uploadInput" />
      </label>
    </span>
  );
}
