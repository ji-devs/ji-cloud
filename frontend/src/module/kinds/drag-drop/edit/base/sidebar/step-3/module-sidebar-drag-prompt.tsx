// The Place tab's sidebar: a picture and what to do.
//
// Owns: elements/src/module/_common/edit/widgets/sidebar-drag-prompt.ts. Consumers: ./step-3.tsx.
// Cases: ../sidebar.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { ImgUi } from "../../../../../../../ui/img-ui/img-ui";
import styles from "./module-sidebar-drag-prompt.module.css";

const STR_LABEL = "Place each item in their correct areas";

export function ModuleSidebarDragPrompt(props: { readonly host?: HostProps | undefined }): JSX.Element {
  const root = hostAttrs("ModuleSidebarDragPrompt", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="dragDrop.dragPrompt">
      <ImgUi path="module/_common/edit/widgets/sidebar/drag-prompt.svg" host={{ class: styles["image"] }} />
      <div class={styles["label"]}>{STR_LABEL}</div>
    </span>
  );
}
