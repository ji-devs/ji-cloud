// The popup when a module's time is over (elements/src/entry/asset/play/jig/time-up-popup.ts, popup-base.ts).
// Consumers: time-up-dialog.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import { ImgUi } from "../../../../ui/img-ui/img-ui";
import base from "./popup-base.module.css";
import styles from "./jig-play-time-up-popup.module.css";

export const STR_TIMES_UP = "Time’s up!";

export interface JigPlayTimeUpPopupProps {
  actions?: JSX.Element;
  host?: HostProps | undefined;
}

export function JigPlayTimeUpPopup(props: JigPlayTimeUpPopupProps): JSX.Element {
  const root = hostAttrs("JigPlayTimeUpPopup", `${base["host"]} ${styles["host"]}`, () => props.host);
  return (
    <span {...root}>
      <div class={[base["topSection"], styles["topSection"]]}>
        <ImgUi path="entry/jig/play/time-up.svg" host={{ class: styles["image"] }} />
        <h2 class={styles["heading"]}>{STR_TIMES_UP}</h2>
      </div>
      <div class={[base["actions"], styles["actions"]]}>{props.actions}</div>
    </span>
  );
}
