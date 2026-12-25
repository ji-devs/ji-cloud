// A pill with a label whose delete button shows on hover (elements/src/core/pills/pill-close.ts). Consumers: publish,
// admin. Cases: those of its callers.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./pill-close.module.css";

export interface PillCloseProps {
  label?: string | undefined;
  /** A PillCloseDelete with data-slot="delete". */
  delete?: JSX.Element;
  host?: HostProps | undefined;
}

export function PillClose(props: PillCloseProps): JSX.Element {
  const root = hostAttrs("PillClose", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span>{props.label ?? ""}</span>
      {props.delete}
    </span>
  );
}
