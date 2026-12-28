// A tooltip with a short text in design-pixel size (elements/src/core/overlays/tooltip/bubble.ts).
// Consumers: module/systems/traces/bubble; module/legacy/play (hotspot, talk-type).
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import type { TooltipColor } from "../tooltip-container/tooltip-container";
import { closeOnOutsideMouseDown, TooltipFrame, type TooltipPlacement } from "../tooltip-container/tooltip-frame";
import styles from "./overlay-tooltip-bubble.module.css";

export interface OverlayTooltipBubbleProps extends TooltipPlacement {
  children?: JSX.Element;
  /** rem; default 200, -1 for none. */
  minWidth?: number | undefined;
  /** rem; default 1000, -1 for none. */
  maxWidth?: number | undefined;
  /** rem; default 30. */
  fontSize?: number | undefined;
  /** Default "green". */
  color?: TooltipColor | undefined;
  /** Every mousedown outside the bubble. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function OverlayTooltipBubble(props: OverlayTooltipBubbleProps): JSX.Element {
  let tooltip: HTMLElement | undefined;
  closeOnOutsideMouseDown(
    () => tooltip,
    () => props.onClose?.(),
  );
  const rem = (value: number) => (value === -1 ? undefined : `${value}rem`);
  const host = hostAttrs("OverlayTooltipBubble", styles["host"], () => props.host);
  return (
    <span {...host}>
      <TooltipFrame placement={props} color={props.color ?? "green"} tooltipRef={(element) => (tooltip = element)}>
        <article class={styles["article"]}>
          <div class={styles["body"]} style={{ "min-width": rem(props.minWidth ?? 200), "max-width": rem(props.maxWidth ?? 1000), "font-size": rem(props.fontSize ?? 30) }}>
            {props.children}
          </div>
        </article>
      </TooltipFrame>
    </span>
  );
}
