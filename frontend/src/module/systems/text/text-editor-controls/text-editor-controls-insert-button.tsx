// "Insert textbox".
//
// Owns: elements/src/module/_common/edit/widgets/text-editor-controls/insert-button.ts.
// Consumers: ./controls.tsx, which listens for the click on the host. Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./text-editor-controls-insert-button.module.css";

const STR_INSERT_TEXTBOX = "Insert textbox";

export interface TextEditorControlsInsertButtonProps {
  disabled?: boolean | undefined;
  host?: HostProps | undefined;
}

export function TextEditorControlsInsertButton(props: TextEditorControlsInsertButtonProps): JSX.Element {
  const root = hostAttrs("TextEditorControlsInsertButton", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="textControls.insert" data-disabled={props.disabled === true ? "" : undefined}>
      <button type="button" class={styles["button"]} disabled={props.disabled ?? false} data-testid="moduleEditor.insertText">
        {STR_INSERT_TEXTBOX}
        <ImgUi path={`module/_common/edit/widgets/sidebar/text-editor-controls/insert-text-${props.disabled === true ? "blue" : "white"}.svg`} />
      </button>
    </span>
  );
}
