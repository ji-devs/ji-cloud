// The frame of the Label tab: the field, and under it the delete and preview buttons.
//
// Owns: elements/src/module/tapping-board/edit/interaction-label.ts; its `mode` has no rule and no caller.
// Consumers: ./step-3.tsx. Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./tapping-board-interaction-label.module.css";

export interface TappingBoardInteractionLabelProps {
  readonly children: JSX.Element;
  /** The slot "delete": the root carries data-slot="delete". */
  readonly delete: JSX.Element;
  /** The slot "main-action": the root carries data-slot="main-action". */
  readonly mainAction: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function TappingBoardInteractionLabel(props: TappingBoardInteractionLabelProps): JSX.Element {
  const root = hostAttrs("TappingBoardInteractionLabel", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="tappingBoard.interactionLabel">
      <div class={styles["mainContent"]}>{props.children}</div>
      <div class={styles["actions"]}>
        {props.delete}
        {props.mainAction}
      </div>
    </span>
  );
}
