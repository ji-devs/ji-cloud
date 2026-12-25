// The "Preview" part of the JIG settings popup: direction and scoring
// (elements/src/entry/asset/edit/sidebar/settings/jig-preview-settings.ts). Consumer: jig-settings-main.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import styles from "./jig-preview-settings.module.css";

const STR_PREVIEW = "Preview";

export interface JigPreviewSettingsProps {
  /** Its labels carry `jigPreviewLabelClass`. */
  readonly children?: JSX.Element;
  readonly host?: HostProps | undefined;
}

/** What `::slotted(label)` selected: the class of a label given as a child. */
export const jigPreviewLabelClass = styles["label"];

export function JigPreviewSettings(props: JigPreviewSettingsProps): JSX.Element {
  const root = hostAttrs("JigPreviewSettings", undefined, () => props.host);
  return (
    <span {...root}>
      <div>
        <h3 class={styles["title"]}>{STR_PREVIEW}</h3>
        <div class={styles["items"]}>{props.children}</div>
      </div>
    </span>
  );
}
