// A row of tabs above the open tab's body, in a module sidebar (elements/src/core/menu/menu-tabs/menu-tabs.ts).
// Consumers: the sidebars of every module editor.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./menu-tabs.module.css";

export interface MenuTabsProps {
  tabs?: JSX.Element;
  body?: JSX.Element;
  host?: HostProps | undefined;
}

export function MenuTabs(props: MenuTabsProps): JSX.Element {
  const root = hostAttrs("MenuTabs", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["tabsWrapper"]}>{props.tabs}</div>
      <div class={styles["body"]}>{props.body}</div>
    </span>
  );
}
