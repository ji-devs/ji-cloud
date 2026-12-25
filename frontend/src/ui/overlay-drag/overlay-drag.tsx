// A box pinned to a target element that the user can then drag away.
//
// Owns: elements/src/core/overlays/drag.ts, with the defaults it gives overlay-content.
// Consumers: ui/hebrew-buttons (the keyboard), module/systems/transform and the area editor of module/systems/traces.
// Cases: hebrew-buttons.test.tsx.
import type { JSX } from "@solidjs/web";
import { DragContainer } from "../drag-container/drag-container";
import { hostAttrs, type HostProps } from "../host";
import { OverlayContent, type OverlayPlacement } from "../overlay-content/overlay-content";
import styles from "./overlay-drag.module.css";

export interface OverlayDragProps extends OverlayPlacement {
  children?: JSX.Element;
  /** Opens where the whole content is on the screen, if it fits: its own box has no size (the CSS module). Read once. */
  keepInside?: boolean | undefined;
  /** Every pointerdown outside the content. */
  onClose?: (() => void) | undefined;
  host?: HostProps | undefined;
}

export function OverlayDrag(props: OverlayDragProps): JSX.Element {
  let content: HTMLSpanElement | undefined;
  const root = hostAttrs("OverlayDrag", undefined, () => props.host);
  return (
    <span {...root}>
      <OverlayContent
        container={props.container ?? "mainOrWindow"}
        target={props.target}
        strategy={props.strategy ?? "none"}
        zLayer="drag"
        contentAnchor={props.contentAnchor ?? "oppositeH"}
        targetAnchor={props.targetAnchor ?? "tr"}
        marginX={props.marginX ?? 0}
        marginY={props.marginY ?? 0}
        measure={props.keepInside === true ? () => content?.querySelector("section")?.firstElementChild : undefined}
        host={{ class: styles["content"] }}
      >
        <DragContainer onClose={() => props.onClose?.()} host={{ ref: (element) => (content = element) }}>
          {props.children}
        </DragContainer>
      </OverlayContent>
    </span>
  );
}
