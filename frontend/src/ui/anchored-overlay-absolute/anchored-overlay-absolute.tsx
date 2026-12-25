// A panel placed beside its anchor by CSS alone, closed by a mousedown elsewhere.
//
// Owns: elements/src/core/overlays/anchored-overlay-absolute.ts. The caller opens it; the element closes itself, which
// it reports with onClose.
// Consumers: ui/hebrew-buttons (the cantillation marks).
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { onWindow } from "../../lib/listen";
import { elementProperty } from "../element-property";
import { hostAttrs, type HostProps } from "../host";
import styles from "./anchored-overlay-absolute.module.css";

export type PositionX = "left-out" | "right-out" | "left-in" | "right-in" | "center";
export type PositionY = "top-out" | "bottom-out" | "top-in" | "bottom-in" | "center";

export interface AnchoredOverlayAbsoluteProps {
  /** Default "right-out". */
  positionX?: PositionX | undefined;
  /** Default "top-out". */
  positionY?: PositionY | undefined;
  open?: boolean | undefined;
  anchor?: JSX.Element;
  overlay?: JSX.Element;
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function AnchoredOverlayAbsolute(props: AnchoredOverlayAbsoluteProps): JSX.Element {
  const root = hostAttrs("AnchoredOverlayAbsolute", styles["host"], () => props.host);
  const open = elementProperty(() => props.open ?? false);
  let element: HTMLElement | undefined;
  onWindow("mousedown", (event) => {
    if (!open.get() || element === undefined || event.composedPath().includes(element)) return;
    open.setNeq(false);
    props.onClose?.();
  });
  return (
    <span
      {...root}
      ref={(host) => {
        element = host;
      }}
      data-open={open.signal() ? "" : undefined}
      data-position-x={props.positionX ?? "right-out"}
      data-position-y={props.positionY ?? "top-out"}
    >
      <div>{props.anchor}</div>
      <div class={styles["overlay"]}>{props.overlay}</div>
    </span>
  );
}
