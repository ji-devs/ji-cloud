// The panel at the left of the JIG player with the JIG's name, its actions and its modules
// (elements/src/entry/asset/play/jig/sidebar/sidebar.ts). It slides in from outside the page when it opens.
// Consumers: sidebar.
import type { JSX } from "@solidjs/web";
import { mediaUi } from "../../../../../lib/path";
import { hostAttrs, type HostProps } from "../../../../../ui/host";
import { ImgUi } from "../../../../../ui/img-ui/img-ui";
import styles from "./jig-play-sidebar.module.css";

export interface JigPlaySidebarProps {
  /** Default false. */
  open?: boolean | undefined;
  jigName?: string | undefined;
  /** data-slot "opener": the Jiggling at the edge of the page. */
  opener?: JSX.Element;
  /** data-slot "close". */
  close?: JSX.Element;
  actions?: JSX.Element;
  modules?: JSX.Element;
  host?: HostProps | undefined;
}

export function JigPlaySidebar(props: JigPlaySidebarProps): JSX.Element {
  const root = hostAttrs("JigPlaySidebar", styles["host"], () => props.host);
  return (
    <span {...root} data-open={props.open === true ? "" : undefined} style={{ "--sidebar-opener-image": `url(${mediaUi("entry/jig/play/sidebar/opener.svg")})` }}>
      {props.opener}
      <main class={styles["main"]}>
        <div class={styles["heading"]}>
          <a class={styles["logo"]} href="/" target="_top">
            <ImgUi path="entry/jig/logo-jigzi.svg" host={{ class: styles["logoImage"] }} />
          </a>
          {props.close}
          <h2 class={styles["name"]}>{props.jigName ?? ""}</h2>
        </div>
        <div class={styles["bottom"]}>
          <div class={styles["actions"]}>{props.actions}</div>
          <div data-shadow class={styles["modules"]}>{props.modules}</div>
        </div>
      </main>
    </span>
  );
}
