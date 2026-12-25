// "Preview JIG" in the sidebar header (elements/src/entry/asset/edit/sidebar/preview-button.ts). Consumer:
// sidebar/header/header.tsx, which listens for the click on the root: the keyboard's click on the button arrives there too.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../ui/host";
import styles from "./edit-sidebar-preview-button.module.css";

const STR_PREVIEW_JIG_LABEL = "Preview ";

export interface EditSidebarPreviewButtonProps {
  readonly assetDisplayName?: string | undefined;
  readonly host?: HostProps | undefined;
}

export function EditSidebarPreviewButton(props: EditSidebarPreviewButtonProps): JSX.Element {
  const root = hostAttrs("EditSidebarPreviewButton", undefined, () => props.host);
  return (
    <span {...root}>
      <button type="button" form="" class={styles["button"]}>
        <svg class={styles["icon"]} viewBox="0 0 14 14" aria-hidden="true">
          <path fill="currentColor" d="M2 0.5l11 6.5-11 6.5z" />
        </svg>
        <span>
          {STR_PREVIEW_JIG_LABEL}
          {props.assetDisplayName ?? ""}
        </span>
      </button>
    </span>
  );
}
