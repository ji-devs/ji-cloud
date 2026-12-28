// The panel of menu lines placed at a target element by itself, for a menu that renders in the page's overlay
// container (elements/src/core/menu/menu-items.ts). Consumer: the cards editor.
import type { JSX } from "@solidjs/web";
import { routedOnSettled } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./menu-items.module.css";

export interface MenuItemsProps {
  /** Placed at this element's top left corner, once, when the panel is created. */
  target?: HTMLElement | undefined;
  offsetVertical?: number | undefined;
  offsetHorizontal?: number | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function MenuItems(props: MenuItemsProps): JSX.Element {
  const root = hostAttrs("MenuItems", styles["host"], () => props.host);
  let panel: HTMLElement | undefined;
  routedOnSettled(() => {
    const rect = props.target?.getBoundingClientRect();
    if (rect === undefined) return;
    panel?.style.setProperty("--items-left", `${rect.left + (props.offsetHorizontal ?? 50)}px`);
    panel?.style.setProperty("--items-top", `${rect.top + (props.offsetVertical ?? 8)}px`);
  });
  return (
    <span {...root} ref={(element) => { panel = element; }}>
      {props.children}
    </span>
  );
}
