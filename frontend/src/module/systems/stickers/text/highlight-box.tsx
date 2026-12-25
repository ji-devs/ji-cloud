// The dashed box that marks a text its author must not miss (the question field of Find the Answer).
//
// Owns: elements/src/module/_common/edit/widgets/transform/highlight.ts.
// Consumers: ./text.tsx. The caller's `screenScale` property was read by nothing (text/dom.rs:187).
// Cases: text.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../../ui/host";
import styles from "./highlight-box.module.css";

/** px; .rectLine has the same width in the CSS. */
const RECT_STROKE_SIZE = 3;

export interface HighlightBoxProps {
  /** px */
  width: number;
  height: number;
  host?: HostProps | undefined;
}

export function HighlightBox(props: HighlightBoxProps): JSX.Element {
  const root = hostAttrs("HighlightBox", styles["host"], () => props.host);
  const middle = `${RECT_STROKE_SIZE / 2}px`;
  const before = `${-RECT_STROKE_SIZE}px`;
  const horizontal = (top: string): JSX.Element => (
    <svg class={styles["svg"]} width={`${props.width}px`} height={`${RECT_STROKE_SIZE}px`} style={{ left: before, top }}>
      <line class={styles["rectLine"]} x1="0" y1={middle} x2={`${props.width}px`} y2={middle} />
    </svg>
  );
  // Legacy behavior: elements/src/module/_common/edit/widgets/transform/highlight.ts:97-109 (PB-T106-highlight-side-length): the side lines
  // are as long as the box is wide, so on a box higher than wide they stop short.
  const vertical = (left: string): JSX.Element => (
    <svg class={styles["svg"]} width={`${RECT_STROKE_SIZE}px`} height={`${props.height}px`} style={{ left, top: before }}>
      <line class={styles["rectLine"]} y1="0" x1={middle} y2={`${props.width}px`} x2={middle} />
    </svg>
  );
  return (
    <span {...root} data-testid="board.highlightBox">
      <svg class={styles["svg"]} width={`${props.width + RECT_STROKE_SIZE * 2}px`} height={`${props.height + RECT_STROKE_SIZE * 2}px`}>
        <rect class={styles["fillRect"]} x={`${RECT_STROKE_SIZE}px`} y={`${RECT_STROKE_SIZE}px`} width={`${props.width}px`} height={`${props.height}px`} />
      </svg>
      {horizontal(before)}
      {horizontal(`${props.height}px`)}
      {vertical(before)}
      {vertical(`${props.width}px`)}
    </span>
  );
}
