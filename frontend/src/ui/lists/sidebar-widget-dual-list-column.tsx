// One column of the two-column word list: its header and its cells.
//
// Owns: elements/src/module/_common/edit/widgets/lists/dual/dual-list-column.ts. The last cell is marked by the
// caller with data-last-child.
// Consumers: ui/lists/dual.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./sidebar-widget-dual-list-column.module.css";

export type ListSide = "left" | "right";

export interface SidebarWidgetDualListColumnProps {
  host?: HostProps;
  side?: ListSide;
  header?: string;
  children?: JSX.Element;
}

export function SidebarWidgetDualListColumn(props: SidebarWidgetDualListColumnProps): JSX.Element {
  const root = hostAttrs("SidebarWidgetDualListColumn", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="cards.dualListColumn" data-side={props.side ?? "left"}>
      <header class={styles["header"]} data-testid="cards.dualListHeader">{props.header ?? ""}</header>
      <div class={styles["list"]}>{props.children}</div>
    </span>
  );
}
