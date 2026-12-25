// What every tooltip shares: the overlay it is placed by, the bubble whose arrow follows the placement, and the
// close on a mousedown outside the bubble (elements/src/core/overlays/tooltip/{bubble,confirm,error,info}.ts).
//
// Consumers: the overlay-tooltip components. Cases: ui/overlay-tooltip-info/overlay-tooltip-info.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { onWindow } from "../../lib/listen";
import type { HostProps } from "../host";
import { OverlayContent, type OverlayPlacement, type ZLayer } from "../overlay-content/overlay-content";
import type { AnchorChange } from "../overlay-content/position";
import { TooltipContainer, type TooltipColor } from "./tooltip-container";

/** The placement props every tooltip passes on; `strategy` defaults to "": the tooltip does not follow its target. */
export interface TooltipPlacement extends OverlayPlacement {
  /** Default "tooltip". */
  zLayer?: ZLayer | undefined;
  arrowNudge?: number | undefined;
}

export interface TooltipFrameProps {
  /** The tooltip's own props, read for the placement. */
  placement: TooltipPlacement;
  color: TooltipColor;
  /** Receives the bubble's root, for closeOnOutsideMouseDown. */
  tooltipRef: (element: HTMLElement) => void;
  overlayHost?: HostProps | undefined;
  children?: JSX.Element;
}

export function TooltipFrame(props: TooltipFrameProps): JSX.Element {
  // The anchors in use, which a flip changes; the bubble starts with the defaults.
  const [anchors, setAnchors] = createSignal<AnchorChange>({ contentAnchor: "oppositeH", targetAnchor: "tr" });
  return (
    <OverlayContent
      container={props.placement.container}
      target={props.placement.target}
      strategy={props.placement.strategy ?? ""}
      zLayer={props.placement.zLayer ?? "tooltip"}
      contentAnchor={props.placement.contentAnchor}
      targetAnchor={props.placement.targetAnchor}
      marginX={props.placement.marginX}
      marginY={props.placement.marginY}
      emptyAtFirst
      onAnchorChanged={setAnchors}
      host={props.overlayHost}
    >
      <TooltipContainer
        color={props.color}
        contentAnchor={anchors().contentAnchor}
        targetAnchor={anchors().targetAnchor}
        arrowNudge={props.placement.arrowNudge}
        host={{ ref: props.tooltipRef }}
      >
        {props.children}
      </TooltipContainer>
    </OverlayContent>
  );
}

/**
 * Calls `onClose` for every mousedown outside the bubble while the calling component is mounted. Called in a
 * component body.
 */
export function closeOnOutsideMouseDown(tooltip: () => HTMLElement | undefined, onClose: () => void): void {
  // Legacy behavior: elements/src/core/overlays/tooltip/info.ts:142-158 (PB-Q-_shared-chrome-55): a mousedown on the
  // element that opened the tooltip closes it.
  // Legacy behavior: info.ts:142-158 (PB-T070-ui-tooltip-self-closed): a tooltip closed with its X keeps reporting a
  // close for every later mousedown while it is mounted.
  onWindow("mousedown", (event) => {
    const element = tooltip();
    if (element === undefined || !event.composedPath().includes(element)) onClose();
  });
}
