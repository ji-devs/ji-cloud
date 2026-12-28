// The frame of the text toolbar: where its buttons, selects and the Hebrew helpers stand.
//
// Owns: elements/src/module/_common/edit/widgets/text-editor-controls/text-editor-controls.ts.
// Consumers: ./controls.tsx. The editor (../slate/slate-editor.tsx) finds it by data-component: the focus may go into it without
// ending the editing.
// Legacy behavior: elements/src/module/_common/edit/widgets/text-editor-controls/text-editor-controls.ts:48-53,106-120 (PB-Q-text-22): the last row has
// two columns and three groups, so the alignment buttons stand on a line of their own, half as wide.
// Cases: controls.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./text-editor-controls.module.css";

export interface TextEditorControlsProps {
  controlsDisabled?: boolean | undefined;
  insertButton?: JSX.Element;
  hebrewButtons?: JSX.Element;
  /** h1, h2, p1, p2 */
  elements?: JSX.Element;
  fontSize?: JSX.Element;
  font?: JSX.Element;
  weight?: JSX.Element;
  /** bold, italic, underline */
  marks?: JSX.Element;
  colors?: JSX.Element;
  /** left, center, right */
  aligns?: JSX.Element;
  host?: HostProps | undefined;
}

export function TextEditorControls(props: TextEditorControlsProps): JSX.Element {
  const root = hostAttrs("TextEditorControls", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="textControls.root" tabindex={0} data-controls-disabled={props.controlsDisabled === true ? "" : undefined}>
      <div>{props.insertButton}</div>
      <div class={styles["divider"]} />
      {props.hebrewButtons}
      <div class={styles["controls"]}>
        <div class={[styles["row"], styles["first"]]}>
          <div class={styles["buttonCollection"]}>{props.elements}</div>
          {props.fontSize}
        </div>
        <div class={[styles["row"], styles["second"]]}>{props.font}</div>
        <div class={[styles["row"], styles["third"]]}>{props.weight}</div>
        <div class={[styles["row"], styles["fourth"]]}>
          <div class={styles["buttonCollection"]}>{props.marks}</div>
          <div class={[styles["buttonCollection"], styles["color"]]}>{props.colors}</div>
          <div class={styles["buttonCollection"]}>{props.aligns}</div>
        </div>
      </div>
    </span>
  );
}
