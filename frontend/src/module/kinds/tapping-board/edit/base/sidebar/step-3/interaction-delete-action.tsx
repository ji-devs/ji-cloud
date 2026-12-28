// The delete button of the Label tab, there while the field has a text.
//
// Owns: elements/src/module/tapping-board/edit/interaction-delete.ts. Consumers: ./step-3.tsx.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { ButtonRect } from "../../../../../../../ui/button-rect/button-rect";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import styles from "./interaction-delete-action.module.css";

const STR_DELETE = "Delete";

export function InteractionDeleteAction(props: { readonly host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("InteractionDeleteAction", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="tappingBoard.labelDelete">
      <ButtonRect kind="text" color="blue">
        <div class={styles["content"]}>
          <ImgUi path="module/_common/edit/widgets/sidebar/icons/delete.svg" />
          {STR_DELETE}
        </div>
      </ButtonRect>
    </span>
  );
}
