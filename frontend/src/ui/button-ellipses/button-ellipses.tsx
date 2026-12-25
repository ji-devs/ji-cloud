// Three blue dots (elements/src/core/buttons/ellipses.ts). Consumer: ui/menu-ellipses. Cases: menu-ellipses.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./button-ellipses.module.css";

const STR_MENU = "Menu";

export interface ButtonEllipsesProps {
  isOpen: boolean;
  host?: HostProps | undefined;
}

export function ButtonEllipses(props: ButtonEllipsesProps): JSX.Element {
  const root = hostAttrs("ButtonEllipses", styles["host"], () => props.host);
  return (
    <span {...root}>
      <button data-shadow type="button" class={styles["button"]} aria-label={STR_MENU} aria-expanded={props.isOpen ? "true" : "false"}>
        <span class={styles["circle"]} />
        <span class={styles["circle"]} />
        <span class={styles["circle"]} />
      </button>
    </span>
  );
}
