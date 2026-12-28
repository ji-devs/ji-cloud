// The row of StepNav steps of an editor (elements/src/core/nav/steps-nav.ts). Consumers: module editor sidebar and
// preview header.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./steps-nav.module.css";

export interface StepsNavProps {
  dense?: boolean | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function StepsNav(props: StepsNavProps): JSX.Element {
  const root = hostAttrs("StepsNav", styles["host"], () => props.host);
  return (
    <span {...root} data-dense={props.dense ?? false}>
      {props.children}
    </span>
  );
}
