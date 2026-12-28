// A round button at the top of the sidebar (elements/src/entry/asset/play/jig/sidebar/action.ts).
// Consumers: sidebar-like, sidebar-share, sidebar-info.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import styles from "./jig-play-sidebar-action.module.css";

export interface JigPlaySidebarActionProps {
  /** Default "like". */
  kind?: "like" | "share" | "info" | undefined;
  /** Default false: liked, or its popup is open. */
  active?: boolean | undefined;
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function JigPlaySidebarAction(props: JigPlaySidebarActionProps): JSX.Element {
  const root = hostAttrs("JigPlaySidebarAction", styles["host"], () => props.host);
  return (
    <span {...root}>
      <button class={styles["button"]} data-testid={props.testId}>
        <ImgUi path={`entry/jig/play/sidebar/action-${props.kind ?? "like"}${props.active === true ? "-active" : ""}.svg`} />
      </button>
    </span>
  );
}
