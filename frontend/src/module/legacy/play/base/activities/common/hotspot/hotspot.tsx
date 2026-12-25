// Draws a hotspot in an activity's SVG, and its tooltip in the page's overlay.
//
// Owns: entry/module/legacy/play/src/base/activities/_common/hotspot/dom.rs. The activities make a new one after each
// resize and each change of phase.
// Legacy behavior: entry/module/legacy/play/src/base/activities/_common/hotspot/dom.rs:40 (PB-Q-legacy-11): a new one fades in again, which undoes a fade out.
// Consumers: activities/{ask-questions,soundboard}. Cases: hotspot.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { isDebugLog, REMOTE_TARGET } from "../../../../../../../lib/env";
import { emitted, routedEffect, routedMemo } from "../../../../../../../lib/routed";
import type { ResizeInfo } from "../../../../../../../lib/stage";
import { OverlayHandle } from "../../../../../../../ui/overlay/overlay-handle";
import { OverlayTooltipBubble } from "../../../../../../../ui/overlay-tooltip-bubble/overlay-tooltip-bubble";
import { shapeAttributes, type ShapeAttributes, type ShapeStyle } from "../../../../../../systems/traces/svg/state";
import { SvgShape } from "../../../../../../systems/traces/svg/svg-shape";
import { opacity } from "./actions";
import type { Hotspot } from "./state";

/** The outline of a hint. */
export const HINT_STYLE: ShapeStyle = { interactive: false, mode: "playHint", kind: "general" };
/** Invisible, with the pointer cursor. */
export const HIDDEN_STYLE: ShapeStyle = { interactive: true, mode: "transparent", kind: "general" };
export const REVEALED_STYLE: ShapeStyle = { interactive: true, mode: "playSelected", kind: "general" };

export interface HotspotViewProps {
  /** Read once, as `info`. */
  readonly hotspot: Hotspot;
  readonly info: ResizeInfo;
  readonly shapeStyle: ShapeStyle;
  readonly onSelect?: (() => void) | undefined;
}

export function HotspotView(props: HotspotViewProps): JSX.Element {
  const { hotspot, info } = untrack(() => ({ hotspot: props.hotspot, info: props.info }));
  // Legacy behavior: entry/module/legacy/play/src/base/activities/_common/hotspot/dom.rs:23-25 (PB-Q-legacy-12): the matrix is only reported, so the area stands where its own
  // coordinates put it.
  if (hotspot.raw.transform_matrix !== undefined && isDebugLog(REMOTE_TARGET)) console.error("shape has a transform matrix, but no size");
  // An arc in the path is a crash; the rest of the slide stays.
  const attributes = routedMemo<ShapeAttributes>(() => shapeAttributes(hotspot.raw.shape, info));
  hotspot.fade.animateTo(0);

  let element: SVGElement | undefined;
  const showOpacity = (value: string): void => element?.setAttribute("opacity", value);
  routedEffect(() => opacity(hotspot), showOpacity);
  const setup = (shape: SVGElement): void => {
    element = shape;
    showOpacity(untrack(() => opacity(hotspot)));
  };
  // Asked for when the tooltip is placed: the area is on the page by then.
  const target = (): DOMRect | undefined => element?.getBoundingClientRect();

  return (
    <>
      <Show when={emitted(attributes)}>{(shape) => <SvgShape attributes={shape()} shapeStyle={props.shapeStyle} onSelect={() => props.onSelect?.()} elementRef={setup} />}</Show>
      <OverlayHandle>
        <Show when={hotspot.tooltip.signal()} keyed>
          {({ text }) => (
            <OverlayTooltipBubble
              target={target}
              targetAnchor="bm"
              contentAnchor="oppositeV"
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
