// The preview button of the Label tab.
//
// Owns: elements/src/module/tapping-board/edit/interaction-preview.ts. Consumers: ./step-3.tsx.
// Cases: ../sidebar.test.tsx.
//
// Legacy behavior: interaction-preview.ts:58-68 (PB-Q-tapping-board-13): only the inner button is disabled; the caller's listener is
// on the root and has no check of its own.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import styles from "./interaction-preview-action.module.css";

const STR_LABEL = "Preview";

export interface InteractionPreviewActionProps {
  readonly disabled: boolean;
  readonly host?: HostProps | undefined;
}

export function InteractionPreviewAction(props: InteractionPreviewActionProps): JSX.Element {
  const root = hostAttrs("InteractionPreviewAction", undefined, () => props.host);
  return (
    <span {...root} data-disabled={props.disabled ? "" : undefined} data-testid="tappingBoard.labelPreview">
      <button class={styles["button"]} type="button" form="" disabled={props.disabled}>
        {STR_LABEL}
        <ImgUi path={`module/_common/edit/widgets/sidebar/icons/action-preview${props.disabled ? "-disabled" : ""}.svg`} host={{ class: styles["icon"] }} />
      </button>
    </span>
  );
}
