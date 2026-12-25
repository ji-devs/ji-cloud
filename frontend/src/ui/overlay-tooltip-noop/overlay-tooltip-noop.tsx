// A tooltip that shows nothing and only reports mousedowns, so a caller can swap it in for an info tooltip
// (elements/src/core/overlays/tooltip/noop.ts). Consumers: the asset player's module assist.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import { OverlayContent } from "../overlay-content/overlay-content";
import { closeOnOutsideMouseDown, type TooltipPlacement } from "../tooltip-container/tooltip-frame";
import styles from "./overlay-tooltip-noop.module.css";

export interface OverlayTooltipNoopProps extends TooltipPlacement {
  /** Every mousedown. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function OverlayTooltipNoop(props: OverlayTooltipNoopProps): JSX.Element {
  // The element it looks for does not exist, so no mousedown is inside (noop.ts:42-50).
  closeOnOutsideMouseDown(
    () => undefined,
    () => props.onClose?.(),
  );
  const host = hostAttrs("OverlayTooltipNoop", styles["host"], () => props.host);
  return (
    <span {...host}>
      <OverlayContent
        container={props.container}
        target={props.target}
        strategy={props.strategy ?? ""}
        zLayer={props.zLayer ?? "tooltip"}
        contentAnchor={props.contentAnchor}
        targetAnchor={props.targetAnchor}
        marginX={props.marginX}
        marginY={props.marginY}
      />
    </span>
  );
}
