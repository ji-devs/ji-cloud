// The outline around a selected item on the board, with a click area and controls at its top corners.
//
// Owns: components/src/box_outline and elements/src/core/box/outline-absolute.ts. Consumers: the Drag & Drop editor,
// the trace editor. Cases: box-outline.test.tsx.
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./box-outline.module.css";

/** The attributes and children of one of the outline's areas; a listener goes in `ref` (lib/listen onCapture). */
export type BoxOutlineArea = JSX.HTMLAttributes<HTMLDivElement>;

export interface BoxOutlineProps {
  /** BoxOutlineStyle::Hidden: no line. */
  lineHidden?: boolean | undefined;
  /**
   * px in the positioned parent. new_transform_size passes transform_signals::aabb_bounds_px(true, ..) with
   * invert_y set.
   */
  bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  topRightHoverOnly?: boolean | undefined;
  topLeftHoverOnly?: boolean | undefined;
  /** Covers the box. This and the corner areas are read once. */
  clickArea?: BoxOutlineArea | undefined;
  /** 16px outside the corner; its style may override the place. */
  topRight?: BoxOutlineArea | undefined;
  topLeft?: BoxOutlineArea | undefined;
  /** `style` is not available: it holds the bounds. */
  host?: Omit<HostProps, "style"> | undefined;
}

export function BoxOutline(props: BoxOutlineProps): JSX.Element {
  const host = hostAttrs("BoxOutline", styles["host"], () => props.host);
  const [isHovered, setIsHovered] = createSignal(false);
  const watchHover = (element: HTMLElement) => {
    element.addEventListener("mouseenter", () => setIsHovered(true));
    element.addEventListener("mouseleave", () => setIsHovered(false));
  };
  const flag = (value: boolean | undefined) => (value === true ? "" : undefined);
  return (
    <span
      {...host}
      ref={watchHover}
      data-linehidden={flag(props.lineHidden)}
      data-top-right-hover-only={flag(props.topRightHoverOnly)}
      data-top-left-hover-only={flag(props.topLeftHoverOnly)}
      data-hover={flag(isHovered())}
      style={{ top: `${props.bounds.y}px`, left: `${props.bounds.x}px`, width: `${props.bounds.width}px`, height: `${props.bounds.height}px` }}
    >
      <Show when={props.clickArea}>{(area) => <div {...area()} data-slot="click-area" />}</Show>
      <Show when={props.topRight}>{(area) => <div {...area()} data-slot="top-right" />}</Show>
      <Show when={props.topLeft}>{(area) => <div {...area()} data-slot="top-left" />}</Show>
    </span>
  );
}
