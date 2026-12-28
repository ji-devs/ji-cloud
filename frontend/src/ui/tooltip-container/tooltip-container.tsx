// The coloured bubble of a tooltip with the arrow that points at its target.
//
// Owns: elements/src/core/overlays/tooltip/container.ts. Consumers: the overlay-tooltip components.
// Cases: tooltip-container.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { emitted, routedMemo } from "../../lib/routed";
import { hostAttrs, type HostProps } from "../host";
import type { Anchor, UsedContentAnchor } from "../overlay-content/position";
import { arrowShape, getArrow, getArrowAnchor, type Arrow, type ArrowShape } from "./arrow";
import styles from "./tooltip-container.module.css";

export type TooltipColor = "blue" | "dark-blue" | "red" | "green" | "light-orange";

export interface TooltipContainerProps {
  children?: JSX.Element;
  /** Default "blue". */
  color?: TooltipColor | undefined;
  /** Default "oppositeH". */
  contentAnchor?: UsedContentAnchor | undefined;
  /** Default "tr". */
  targetAnchor?: Anchor | undefined;
  /** px the arrow moves along the bubble's edge, away from the corner. */
  arrowNudge?: number | undefined;
  host?: HostProps | undefined;
}

export function TooltipContainer(props: TooltipContainerProps): JSX.Element {
  const arrowAnchor = routedMemo(() => getArrowAnchor(props.contentAnchor ?? "oppositeH", props.targetAnchor ?? "tr"));
  // As thick as --tooltip-border-width of the color.
  const shape = (): ArrowShape => arrowShape((props.color ?? "blue") === "blue" ? 1 : 3);
  const arrow = routedMemo(() => {
    const value = getArrow(arrowAnchor(), props.arrowNudge ?? 0, shape());
    // Legacy behavior: elements/src/core/overlays/tooltip/container.ts:344 (PB-Q-_shared-chrome-57): logged in every build.
    if (value !== undefined) console.log(arrowAnchor(), value.style);
    return value;
  });
  const arrowAt = (isFirst: boolean) => {
    const value = emitted(arrow);
    return value?.isFirst === isFirst ? value : undefined;
  };
  const host = hostAttrs("TooltipContainer", styles["host"], () => props.host);
  return (
    <span
      {...host}
      data-testid="overlay.tooltipContainer"
      data-color={props.color ?? "blue"}
      data-arrowanchor={emitted(arrowAnchor)}
    >
      <Show when={arrowAt(true)}>{(value) => <TooltipArrow arrow={value()} shape={shape()} />}</Show>
      <div class={styles["main"]}>{props.children}</div>
      <Show when={arrowAt(false)}>{(value) => <TooltipArrow arrow={value()} shape={shape()} />}</Show>
    </span>
  );
}

function TooltipArrow(props: { arrow: Arrow; shape: ArrowShape }): JSX.Element {
  return (
    <div style={props.arrow.containerStyle}>
      <div style={props.arrow.style}>
        <svg xmlns="http://www.w3.org/2000/svg" version="1.1" class={styles["tri"]} width={props.shape.width} height={props.shape.height}>
          <path class={styles["triPath"]} d={props.shape.triangle} />
        </svg>
        <For each={props.shape.outlines}>
          {(path) => (
            <svg xmlns="http://www.w3.org/2000/svg" version="1.1" class={styles["triRepaint"]} width={props.shape.width} height={props.shape.height}>
              <path class={styles["triRepaintPath"]} d={path} />
            </svg>
          )}
        </For>
      </div>
    </div>
  );
}
