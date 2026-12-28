// The light layer over the whole window that centres a dialog (elements/src/core/overlays/dialog-backdrop.ts).
// Consumers: ui/dialog.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./dialog-backdrop.module.css";

export interface DialogBackdropProps {
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function DialogBackdrop(props: DialogBackdropProps): JSX.Element {
  const host = hostAttrs("DialogBackdrop", styles["host"], () => props.host);
  return <span {...host}>{props.children}</span>;
}
