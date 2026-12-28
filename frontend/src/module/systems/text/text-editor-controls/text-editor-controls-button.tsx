// One round button of the text toolbar.
//
// Owns: elements/src/module/_common/edit/widgets/text-editor-controls/button.ts, without its two direction kinds, which nothing
// renders (PB-Q-text-22).
// Consumers: ./controls.tsx, ./color-controls.tsx; they listen for the click on the host. Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import styles from "./text-editor-controls-button.module.css";

export type TextControlKind =
  | "h1"
  | "h2"
  | "p1"
  | "p2"
  | "bold"
  | "italic"
  | "underline"
  | "align-left"
  | "align-center"
  | "align-right"
  | "color"
  | "highlight-color"
  | "box-color";

export interface TextEditorControlsButtonProps {
  kind?: TextControlKind | undefined;
  active?: boolean | undefined;
  host?: HostProps | undefined;
}

export function TextEditorControlsButton(props: TextEditorControlsButtonProps): JSX.Element {
  const root = hostAttrs("TextEditorControlsButton", styles["host"], () => props.host);
  const kind = (): TextControlKind => props.kind ?? "h1";
  return (
    <span {...root} data-testid="text.controlButton" data-kind={kind()} data-active={props.active === true ? "" : undefined}>
      <button type="button" class={styles["button"]}>
        <ImgUi path={`module/_common/edit/widgets/sidebar/text-editor-controls/${kind()}${props.active === true ? "-active" : ""}.svg`} host={{ class: styles["icon"] }} />
      </button>
    </span>
  );
}
