// The tab shape of a module sidebar (elements/src/core/menu/menu-tabs/menu-tab.ts). Consumer: MenuTabWithTitle.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./menu-tab.module.css";

export interface MenuTabProps {
  active?: boolean | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function MenuTab(props: MenuTabProps): JSX.Element {
  const root = hostAttrs("MenuTab", styles["host"], () => props.host);
  return (
    <span {...root} data-active={props.active ?? false}>
      {props.children}
    </span>
  );
}
