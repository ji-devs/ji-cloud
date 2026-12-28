// A window-sized layer that centres its content while open and closes on a mousedown outside it.
//
// Owns: elements/src/core/overlays/dialog-overlay.ts. Consumers: the asset player's popups, the user settings.
// Cases: dialog-overlay.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { onWindow } from "../../lib/listen";
import { routedEffect } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import styles from "./dialog-overlay.module.css";

export interface DialogOverlayProps {
  children?: JSX.Element;
  /** Default true: a mousedown outside hides the layer by itself, before onClose. */
  autoClose?: boolean | undefined;
  /** Default false. A new value applies again after the layer closed itself. */
  open?: boolean | undefined;
  /** A mousedown outside the content while open, or Escape. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function DialogOverlay(props: DialogOverlayProps): JSX.Element {
  let overlay: HTMLDivElement | undefined;
  const [closedItself, setClosedItself] = createSignal(false);
  const isOpen = () => props.open === true && !closedItself();
  routedEffect(
    () => props.open,
    () => {
      setClosedItself(false);
    },
  );
  onWindow("mousedown", (event) => {
    if (!isOpen() || overlay === undefined || event.composedPath().includes(overlay)) return;
    if (props.autoClose ?? true) setClosedItself(true);
    props.onClose?.();
  });
  onWindow("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || !isOpen()) return;
    if (props.autoClose ?? true) setClosedItself(true);
    props.onClose?.();
  });
  const host = hostAttrs("DialogOverlay", styles["host"], () => props.host);
  return (
    <span {...host} data-open={isOpen() ? "" : undefined}>
      <div ref={overlay}>{props.children}</div>
    </span>
  );
}
