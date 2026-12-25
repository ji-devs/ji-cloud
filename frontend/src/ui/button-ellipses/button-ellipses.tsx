// Three blue dots (elements/src/core/buttons/ellipses.ts). Consumer: ui/menu-ellipses. Cases: menu-ellipses.test.tsx.
// Legacy behavior: no native button inside, so the keyboard cannot reach it (ellipses.ts:36-43,
// PB-Q-admin-media-58).
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./button-ellipses.module.css";

export interface ButtonEllipsesProps {
  host?: HostProps | undefined;
}

export function ButtonEllipses(props: ButtonEllipsesProps): JSX.Element {
  const root = hostAttrs("ButtonEllipses", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["circle"]} style={{ "grid-area": "l" }} />
      <div class={styles["circle"]} style={{ "grid-area": "m" }} />
      <div class={styles["circle"]} style={{ "grid-area": "r" }} />
    </span>
  );
}
