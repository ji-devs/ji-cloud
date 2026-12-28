// The red tooltip that points out what keeps a JIG from being published, and the scroll that brings its window into
// view (frontend/apps/crates/entry/asset/edit/src/edit/sidebar/dom.rs:127-153, spot/dom.rs:263-293).
// Consumers: sidebar.tsx (the publish window), spot/sidebar-spot.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { emitted, routedEffect, routedMemo } from "../../../../../lib/routed";
import { OverlayHandle } from "../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipError } from "../../../../../ui/overlay-tooltip-error/overlay-tooltip-error";

export interface ProblemTooltipProps {
  readonly shown: boolean;
  readonly text: string;
  /** The window; read when the tooltip opens. */
  readonly target: () => HTMLElement | undefined;
  readonly marginX?: number | undefined;
  readonly onClose: () => void;
}

export function ProblemTooltip(props: ProblemTooltipProps): JSX.Element {
  const shown = routedMemo(() => props.shown);
  routedEffect(
    () => shown(),
    (isShown) => {
      if (isShown) props.target()?.scrollIntoView({ behavior: "smooth" });
    },
  );
  return (
    <Show when={emitted(shown) === true}>
      <OverlayHandle>
        <OverlayTooltipError
          target={props.target()}
          targetAnchor="tr"
          contentAnchor="oppositeH"
          marginX={props.marginX}
          strategy="track"
          host={{ style: { width: "350px" } }}
          onClose={() => props.onClose()}
        >
          {props.text}
        </OverlayTooltipError>
      </OverlayHandle>
    </Show>
  );
}
