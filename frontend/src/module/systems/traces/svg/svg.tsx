// The SVG layer over the stage that holds the traces (render_masks and render_simple of
// components/src/traces/svg/dom.rs). Consumers: the shown traces, the trace editor. Cases: svg.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { onCapture, onWindowCapture } from "../../../../lib/listen";
import { noSelection } from "../../../../lib/no-selection";
import { resizeInfo } from "../../../../lib/stage";
import { px } from "./state";
import styles from "./styles.module.css";

export interface TracesSvgProps {
  /**
   * The shapes that cut holes in a dark shade over the stage; the shade is there when this is given. Whether it is
   * given is read once.
   */
  masks?: JSX.Element;
  /** The drawn shapes, above the shade. */
  children?: JSX.Element;
  /** A pointer went down on the shade (not on a drawn shape); viewport px, whole numbers. */
  onPointerDown?: ((x: number, y: number) => void) | undefined;
  /** A pointer went up or was cancelled anywhere in the window. */
  onPointerUp?: ((x: number, y: number) => void) | undefined;
  onPointerMove?: ((x: number, y: number) => void) | undefined;
}

// Legacy behavior: components/src/traces/svg/dom.rs:177 (PB-Q-shared-board-517): one id for every mask of the page, so a
// second layer with holes shows the holes of the first.
const MASK_ID = "maskPath";

export function TracesSvg(props: TracesSvgProps): JSX.Element {
  const hasMasks = "masks" in props;
  const report = (handler: ((x: number, y: number) => void) | undefined, event: PointerEvent): void => {
    handler?.(Math.trunc(event.clientX), Math.trunc(event.clientY));
  };
  onWindowCapture("pointerup", (event) => report(props.onPointerUp, event));
  onWindowCapture("pointercancel", (event) => report(props.onPointerUp, event));
  onWindowCapture("pointermove", (event) => report(props.onPointerMove, event));
  const width = () => px(resizeInfo().width);
  const height = () => px(resizeInfo().height);
  return (
    <svg
      class={styles["svg"]}
      width={width()}
      height={height()}
      style={hasMasks ? "touch-action:none" : undefined}
      ref={noSelection}
      data-testid="traces.layer"
      data-traces={hasMasks ? "masks" : "simple"}
    >
      <Show when={hasMasks}>
        <rect
          ref={onCapture("pointerdown", (event) => report(props.onPointerDown, event))}
          mask={`url(#${MASK_ID})`}
          x="0"
          y="0"
          width={width()}
          height={height()}
          class={styles["bgFill"]}
          data-testid="traces.backdrop"
        />
        <defs>
          <mask id={MASK_ID}>
            <rect x="0" y="0" width={width()} height={height()} class={styles["bgMask"]} />
            {props.masks}
          </mask>
        </defs>
      </Show>
      {props.children}
    </svg>
  );
}
