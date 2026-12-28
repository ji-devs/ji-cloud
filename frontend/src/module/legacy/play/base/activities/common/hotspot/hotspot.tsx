// Draws a hotspot in an activity's SVG, and its tooltip in the page's overlay.
//
// Owns: entry/module/legacy/play/src/base/activities/_common/hotspot/dom.rs.
// Consumers: activities/{ask-questions,soundboard}. Cases: hotspot.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { denormalizeMatrix, matrixString } from "../../../../../../../lib/math/mat4";
import { emitted, routedEffect, routedMemo } from "../../../../../../../lib/routed";
import type { ResizeInfo } from "../../../../../../../lib/stage";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipBubble } from "../../../../../../../ui/overlay-tooltip-bubble/overlay-tooltip-bubble";
import { shapeAttributes, type ShapeAttributes, type ShapeStyle } from "../../../../../../systems/traces/svg/state";
import { SvgShape } from "../../../../../../systems/traces/svg/svg-shape";
import { opacity } from "./actions";
import type { Hotspot, Tooltip } from "./state";

/** The outline of a hint. */
export const HINT_STYLE: ShapeStyle = { interactive: false, mode: "playHint", kind: "general" };
/** Invisible, with the pointer cursor. */
export const HIDDEN_STYLE: ShapeStyle = { interactive: true, mode: "transparent", kind: "general" };
export const REVEALED_STYLE: ShapeStyle = { interactive: true, mode: "playSelected", kind: "general" };

/** The area of a question that was answered: it can't be clicked any more. */
export const FOUND_STYLE: ShapeStyle = { ...REVEALED_STYLE, interactive: false };

/** rem. The stage of these slides is narrower than that of the other activities, so a rem is larger. */
export const LEGACY_TOOLTIP = { minWidth: 100, maxWidth: 400, fontSize: 20 } as const;

export interface HotspotViewProps {
  /** Read once. */
  readonly hotspot: Hotspot;
  readonly info: ResizeInfo;
  readonly shapeStyle: ShapeStyle;
  readonly onSelect?: (() => void) | undefined;
}

export function HotspotView(props: HotspotViewProps): JSX.Element {
  const hotspot = untrack(() => props.hotspot);
  // An arc in the path is a crash; the rest of the slide stays.
  const attributes = routedMemo<ShapeAttributes>(() => shapeAttributes(hotspot.raw.shape, props.info));
  const transform = (): string | undefined => {
    const matrix = hotspot.raw.transform_matrix;
    return matrix === undefined ? undefined : `transform: ${matrixString(denormalizeMatrix(matrix, props.info))}; transform-origin: 0 0;`;
  };

  let element: SVGElement | undefined;
  const showOpacity = (value: string): void => element?.setAttribute("opacity", value);
  routedEffect(() => opacity(hotspot), showOpacity);
  const setup = (shape: SVGElement): void => {
    element = shape;
    showOpacity(untrack(() => opacity(hotspot)));
  };
  // Asked for when the tooltip is placed: the area is on the page by then.
  const target = (): DOMRect | undefined => element?.getBoundingClientRect();

  // A new object after each resize too, so that the bubble is placed anew.
  const tooltip = (): (Tooltip & { readonly info: ResizeInfo }) | undefined => {
    const now = hotspot.tooltip.signal();
    return now === undefined ? undefined : { ...now, info: props.info };
  };

  return (
    <>
      <Show when={emitted(attributes)}>{(shape) => <SvgShape attributes={shape()} shapeStyle={props.shapeStyle} transform={transform()} onSelect={() => props.onSelect?.()} elementRef={setup} />}</Show>
      <OverlayHandle>
        <Show when={tooltip()} keyed>
          {({ text }) => (
            <OverlayTooltipBubble
              target={target}
              targetAnchor="bm"
              contentAnchor="oppositeV"
              {...LEGACY_TOOLTIP}
              host={{
                "data-testid": "legacy.tooltip",
                get style() {
                  return { "pointer-events": "none", opacity: opacity(hotspot) } as const;
                },
              }}
            >
              {text}
            </OverlayTooltipBubble>
          )}
        </Show>
      </OverlayHandle>
    </>
  );
}
