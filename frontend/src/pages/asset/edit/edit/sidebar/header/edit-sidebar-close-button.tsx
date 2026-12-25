// The round arrow that collapses and opens the sidebar (elements/src/entry/asset/edit/sidebar/close-button.ts).
// Consumer: sidebar/header/header.tsx, which listens for the click on the root.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import styles from "./edit-sidebar-close-button.module.css";

export interface EditSidebarCloseButtonProps {
  readonly host?: HostProps | undefined;
  readonly testId?: string | undefined;
}

export function EditSidebarCloseButton(props: EditSidebarCloseButtonProps): JSX.Element {
  const root = hostAttrs("EditSidebarCloseButton", styles["host"], () => props.host);
  return (
    <span {...root}>
      <button form="" class={styles["button"]} data-testid={props.testId}>
        <ImgUi path="entry/jig/collapse.svg" host={{ class: styles["img"] }} />
        <ImgUi path="entry/jig/collapse-blue-bg.svg" host={{ class: [styles["img"], styles["hover"]] }} />
      </button>
    </span>
  );
}
