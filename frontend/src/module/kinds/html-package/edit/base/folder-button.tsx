// The buttons that open the browser's own pickers: one for a folder, and a quieter one for a zip.
//
// Consumers: ./main, ./sidebar. Cases: ../editor.test.tsx, ../source.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../../lib/listen";
import { ButtonRect, type ButtonRectKind } from "../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import styles from "./folder-button.module.css";
import { readFolder, readZip } from "./folder";
import type { Upload } from "./upload";

/** Some phones and tablets have a picker for files only. */
const STR_NO_FOLDERS = "This browser can’t upload a whole folder. Choose a .zip file, or try it on a computer.";
const STR_ZIP = "or a .zip file";

export interface FolderButtonProps {
  readonly upload: Upload;
  readonly kind: Extract<ButtonRectKind, "filled" | "outline">;
  readonly label: string;
  /** For the source of an activity, which keeps the files that an activity has no use for. */
  readonly isSource?: boolean;
}

export function FolderButton(props: FolderButtonProps): JSX.Element {
  let folderInput!: HTMLInputElement;
  let zipInput!: HTMLInputElement;
  const testId = (): string => (props.isSource === true ? "htmlPackage.source" : "htmlPackage");
  const onFolder = (): void => {
    const files = folderInput.files ?? [];
    const folder = readFolder(files, props.isSource);
    const hasOnlyFiles = folder === undefined && files.length > 0;
    // The same folder can be chosen again, with its files changed.
    folderInput.value = "";
    if (folder !== undefined) props.upload.start(folder);
    else if (hasOnlyFiles) props.upload.refuse(STR_NO_FOLDERS);
  };
  const onZip = (): void => {
    const zip = zipInput.files?.[0];
    zipInput.value = "";
    if (zip !== undefined) props.upload.start(readZip(zip));
  };
  return (
    <div class={styles["buttons"]}>
      <input
        ref={(element) => {
          folderInput = element;
          element.webkitdirectory = true;
        }}
        type="file"
        form=""
        hidden
        data-shadow
        onChange={onFolder}
        data-testid={`${testId()}.folder`}
      />
      <input ref={(element) => (zipInput = element)} type="file" accept=".zip" form="" hidden data-shadow onChange={onZip} data-testid={`${testId()}.zip`} />
      <ButtonRect
        color="blue"
        size={props.isSource === true ? "regular" : "large"}
        kind={props.kind}
        testId={`${testId()}.choose`}
        host={{ ref: onCapture("click", () => folderInput.click()) }}
      >
        <FaIcon icon="fa-regular fa-folder-open" />
        {props.label}
      </ButtonRect>
      <ButtonRect color="blue" kind="text" testId={`${testId()}.chooseZip`} host={{ ref: onCapture("click", () => zipInput.click()) }}>
        {STR_ZIP}
      </ButtonRect>
    </div>
  );
}
