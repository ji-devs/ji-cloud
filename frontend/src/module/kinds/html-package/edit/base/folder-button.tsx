// The button that opens the browser's own folder picker.
//
// Consumers: ./main, ./sidebar. Cases: ./views.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../../lib/listen";
import { ButtonRect, type ButtonRectKind } from "../../../../../ui/button-rect/button-rect";
import { FaIcon } from "../../../../../ui/fa-icon/fa-icon";
import { readFolder } from "./folder";
import type { Upload } from "./upload";

const STR_CHOOSE = "Choose a folder";
const STR_CHOOSE_ANOTHER = "Choose another folder";

export interface FolderButtonProps {
  readonly upload: Upload;
  readonly kind: Extract<ButtonRectKind, "filled" | "outline">;
  readonly isAnother: boolean;
}

export function FolderButton(props: FolderButtonProps): JSX.Element {
  let input!: HTMLInputElement;
  const onChange = (): void => {
    const folder = readFolder(input.files ?? []);
    // The same folder can be chosen again, with its files changed.
    input.value = "";
    if (folder !== undefined) props.upload.start(folder);
  };
  return (
    <>
      <input
        ref={(element) => {
          input = element;
          element.webkitdirectory = true;
        }}
        type="file"
        form=""
        hidden
        data-shadow
        onChange={onChange}
        data-testid="htmlPackage.folder"
      />
      <ButtonRect color="blue" size="large" kind={props.kind} testId="htmlPackage.choose" host={{ ref: onCapture("click", () => input.click()) }}>
        <FaIcon icon="fa-regular fa-folder-open" />
        {props.isAnother ? STR_CHOOSE_ANOTHER : STR_CHOOSE}
      </ButtonRect>
    </>
  );
}
