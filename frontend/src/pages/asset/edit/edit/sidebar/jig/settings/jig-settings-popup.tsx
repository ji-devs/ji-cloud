// The body of the JIG settings popup (elements/src/entry/asset/edit/sidebar/settings/jig-settings.ts). Consumer:
// jig-settings-main.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../../../ui/host";
import { PopupBody } from "../../../../../../../ui/popup-body/popup-body";
import styles from "./jig-settings-popup.module.css";

const STR_HEADER = "JIG Settings";
const STR_CREATOR = "Creator";

export interface JigSettingsPopupProps {
  /** Its root carries data-slot="close": popup-body's rules for its close slot select it. */
  readonly close?: JSX.Element;
  readonly creator?: JSX.Element;
  readonly preview?: JSX.Element;
  readonly host?: HostProps | undefined;
}

export function JigSettingsPopup(props: JigSettingsPopupProps): JSX.Element {
  const root = hostAttrs("JigSettingsPopup", undefined, () => props.host);
  return (
    <span {...root}>
      <PopupBody
        host={{ class: styles["popup"] }}
        close={props.close}
        heading={<h2 data-slot="heading">{STR_HEADER}</h2>}
        body={
          <div class={styles["settings"]} data-slot="body">
            <div>
              <h3 class={styles["title"]}>{STR_CREATOR}</h3>
              <div class={styles["creatorItems"]}>{props.creator}</div>
            </div>
            <div class={styles["divider"]} />
            {props.preview}
          </div>
        }
      />
    </span>
  );
}
