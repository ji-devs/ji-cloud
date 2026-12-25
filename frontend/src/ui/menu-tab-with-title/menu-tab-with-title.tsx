// A sidebar tab with its icon and label (elements/src/core/menu/menu-tabs/menu-tab-with-title.ts). Consumer: Tab
// (ui/tabs); the click listener is on the host.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { MenuTab } from "../menu-tab/menu-tab";
import { MenuTabTitle, type TabKind } from "../menu-tab-title/menu-tab-title";
import styles from "./menu-tab-with-title.module.css";

export interface MenuTabWithTitleProps {
  kind?: TabKind | undefined;
  active?: boolean | undefined;
  small?: boolean | undefined;
  disabled?: boolean | undefined;
  host?: HostProps | undefined;
}

export function MenuTabWithTitle(props: MenuTabWithTitleProps): JSX.Element {
  const root = hostAttrs("MenuTabWithTitle", styles["host"], () => props.host);
  return (
    <span {...root} data-testid="moduleEditor.tab" data-small={props.small === true ? "" : undefined} data-disabled={props.disabled ?? false}>
      <MenuTab active={props.active}>
        <MenuTabTitle kind={props.kind} disabled={props.disabled} active={props.active} small={props.small} />
      </MenuTab>
    </span>
  );
}
