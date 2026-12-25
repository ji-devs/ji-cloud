// A tooltip with an alert icon and a message (elements/src/core/overlays/tooltip/error.ts).
// Consumers: the asset editor's sidebar, ui/lists.
// Legacy behavior: elements/src/core/overlays/tooltip/error.ts:29-35 (PB-Q-_shared-chrome-54): the colour is not put on
// the root, so the root's own beige and red frames never show; only the bubble is coloured.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { ImgUi } from "../img-ui/img-ui";
import type { TooltipColor } from "../tooltip-container/tooltip-container";
import { closeOnOutsideMouseDown, TooltipFrame, type TooltipPlacement } from "../tooltip-container/tooltip-frame";
import styles from "./overlay-tooltip-error.module.css";

export interface OverlayTooltipErrorProps extends TooltipPlacement {
  children?: JSX.Element;
  /** px; default -1, none. */
  maxWidth?: number | undefined;
  /** Default "red". */
  color?: TooltipColor | undefined;
  /** Every mousedown outside the bubble. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function OverlayTooltipError(props: OverlayTooltipErrorProps): JSX.Element {
  let tooltip: HTMLElement | undefined;
  closeOnOutsideMouseDown(
    () => tooltip,
    () => props.onClose?.(),
  );
  const maxWidth = () => props.maxWidth ?? -1;
  const host = hostAttrs("OverlayTooltipError", styles["host"], () => props.host);
  return (
    <span {...host} data-testid="overlay.tooltipError">
      <TooltipFrame placement={props} color={props.color ?? "red"} tooltipRef={(element) => (tooltip = element)}>
        <article class={styles["article"]}>
          <ImgUi path="core/tooltips/alert.svg" />
          <div class={styles["body"]} style={{ "max-width": maxWidth() === -1 ? undefined : `${maxWidth()}px` }}>
            {props.children}
          </div>
        </article>
      </TooltipFrame>
    </span>
  );
}
