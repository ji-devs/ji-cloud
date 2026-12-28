// The frame with its handles around the selected thing: dashed sides, resize dots, the rotate button and the menu button.
//
// Owns: elements/src/module/_common/edit/widgets/transform/box.ts. It only reports where a pointer went down.
// Consumers: transform.tsx. Cases: transform.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { noSelection } from "../../../lib/no-selection";
import type { Pair } from "../../../lib/stage";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { ImgUi } from "../../../ui/img-ui/img-ui";
import type { ResizeLevel } from "./state";
import styles from "./transform-box.module.css";

export type DotPos = "tl" | "t" | "tr" | "l" | "r" | "bl" | "b" | "br";

const DOTS: readonly DotPos[] = ["tl", "t", "tr", "l", "r", "bl", "b", "br"];
const CORNERS: readonly DotPos[] = DOTS.filter((pos) => pos.length === 2);

const BUTTON_RADIUS = 16;
const DOT_RADIUS = 7;
/** Between the frame and the dots. */
const DOT_OFFSET = 4;
/** The CSS of .rectLine has the same number. */
const RECT_STROKE = 3;
/** rem */
const ROT_LINE_DISTANCE = 30;
/** The CSS of .rotLine has the same number. */
const ROT_STROKE = 2;
/** From the middle of a dot to the middle of the menu button above it. */
const MENU_BUTTON_DISTANCE = 25;
/** Two corners that far apart in height count as equally high. */
const SAME_HEIGHT = 0.5;

export interface TransformBoxPoint {
  /** viewport px */
  readonly x: number;
  readonly y: number;
}

export interface TransformBoxHandle {
  readonly element: HTMLElement;
}

export interface TransformBoxProps {
  /** px */
  width: number;
  height: number;
  /** The cosine and the sine of how far the box is turned, clockwise. */
  turn: Pair;
  isTransforming: boolean;
  hasMenu: boolean;
  /** Its right side is the canvas's edge, which would cut off the menu button above the corner. Default false. */
  isAtRightEdge?: boolean | undefined;
  resizeLevel: ResizeLevel;
  /** The slot "menu-btn". */
  menuButton?: JSX.Element;
  onMoveStart?: ((point: TransformBoxPoint) => void) | undefined;
  onRotateStart?: ((point: TransformBoxPoint) => void) | undefined;
  onResizeStart?: ((point: TransformBoxPoint & { readonly pos: DotPos }) => void) | undefined;
  onRectDoubleClick?: (() => void) | undefined;
  handle?: ((api: TransformBoxHandle) => void) | undefined;
  host?: HostProps | undefined;
}

export function TransformBox(props: TransformBoxProps): JSX.Element {
  const root = hostAttrs("TransformBox", styles["host"], () => props.host);
  const setUp = (element: HTMLElement): void => {
    // Safari on iOS reports no double click inside the svg without a listener here.
    element.addEventListener("dblclick", () => undefined);
    // The shadow root of the old source kept a selection inside (elements/src/module/_common/edit/widgets/transform/box.ts).
    noSelection(element);
    props.handle?.({ element });
  };

  const position = (pos: DotPos): Pair => {
    const { width, height } = props;
    const before = -(DOT_RADIUS * 2 + DOT_OFFSET);
    const after = DOT_RADIUS / 2 + DOT_OFFSET / 2;
    const x = pos.endsWith("l") ? before : pos.endsWith("r") ? width + after : width / 2 - DOT_RADIUS;
    const y = pos.startsWith("t") ? before : pos.startsWith("b") ? height + after : height / 2 - DOT_RADIUS;
    return [x, y];
  };
  const shownDots = (): readonly DotPos[] => (props.resizeLevel === "none" ? [] : props.resizeLevel === "keep-aspect-ratio" ? CORNERS : DOTS);
  const rotateButtonStyle = (): JSX.CSSProperties => {
    const [x] = position("t");
    return {
      left: `calc(${x}px - ${BUTTON_RADIUS}px + ${DOT_RADIUS}px)`,
      top: `calc(${RECT_STROKE}px - ${BUTTON_RADIUS * 3}px - ${DOT_RADIUS}px)`,
    };
  };
  /** The menu button stands above the highest corner on the screen, the right one of two at the same height, with or without dots. */
  const menuButtonStyle = (): JSX.CSSProperties => {
    const [cos, sin] = props.turn;
    let best: { readonly dot: Pair; readonly onScreen: Pair } = { dot: [0, 0], onScreen: [0, Infinity] };
    for (const pos of CORNERS) {
      const [left, top] = position(pos);
      const dot: Pair = [left + DOT_RADIUS, top + DOT_RADIUS];
      const [x, y] = [dot[0] - props.width / 2, dot[1] - props.height / 2];
      const onScreen: Pair = [cos * x - sin * y, sin * x + cos * y];
      // The left side of a box at the right edge can be outside the canvas.
      if (props.isAtRightEdge === true && onScreen[0] < 0) continue;
      const higher = best.onScreen[1] - onScreen[1];
      if (higher > SAME_HEIGHT || (higher > -SAME_HEIGHT && onScreen[0] > best.onScreen[0])) best = { dot, onScreen };
    }
    // To the left as one sees it, however the box is turned.
    const inwards = props.isAtRightEdge === true ? BUTTON_RADIUS + DOT_OFFSET + DOT_RADIUS : 0;
    const x = best.dot[0] - cos * inwards;
    const y = best.dot[1] + sin * inwards;
    return { left: `${x - sin * MENU_BUTTON_DISTANCE - BUTTON_RADIUS}px`, top: `${y - cos * MENU_BUTTON_DISTANCE - BUTTON_RADIUS}px` };
  };
  const point = (event: MouseEvent): TransformBoxPoint => ({ x: event.clientX, y: event.clientY });

  const middle = `${RECT_STROKE / 2}px`;
  const horizontal = (top: () => number): JSX.Element => (
    <svg class={styles["svg"]} width={`${props.width}px`} height={`${RECT_STROKE}px`} style={{ left: `${-RECT_STROKE}px`, top: `${top()}px` }}>
      <line class={styles["rectLine"]} x1="0" y1={middle} x2={`${props.width}px`} y2={middle} />
    </svg>
  );
  const vertical = (left: () => number): JSX.Element => (
    <svg class={styles["svg"]} width={`${RECT_STROKE}px`} height={`${props.height}px`} style={{ left: `${left()}px`, top: `${-RECT_STROKE}px` }}>
      <line class={styles["rectLine"]} y1="0" x1={middle} y2={`${props.height}px`} x2={middle} />
    </svg>
  );

  return (
    <span
      {...root}
      ref={setUp}
      tabindex={0}
      data-testid="moduleEditor.selectionBox"
      data-istransforming={props.isTransforming ? "" : undefined}
      data-hasmenu={props.hasMenu ? "" : undefined}
      data-resizelevel={props.resizeLevel}
    >
      <svg class={styles["svg"]} width={`${props.width + RECT_STROKE * 2}px`} height={`${props.height + RECT_STROKE * 2}px`}>
        <rect
          class={styles["fillRect"]}
          data-testid="transform.rect"
          x={`${RECT_STROKE}px`}
          y={`${RECT_STROKE}px`}
          width={`${props.width}px`}
          height={`${props.height}px`}
          onPointerDown={(event) => props.onMoveStart?.(point(event))}
          onDblClick={() => props.onRectDoubleClick?.()}
        />
      </svg>
      {horizontal(() => -RECT_STROKE)}
      {horizontal(() => props.height)}
      {vertical(() => -RECT_STROKE)}
      {vertical(() => props.width)}
      <For each={shownDots()}>
        {(pos) => (
          <svg
            class={styles["svg"]}
            width={`${DOT_RADIUS * 2}px`}
            height={`${DOT_RADIUS * 2}px`}
            style={{ left: `${position(pos)[0]}px`, top: `${position(pos)[1]}px` }}
          >
            <circle
              class={styles["dot"]}
              data-testid="transform.dot"
              data-pos={pos}
              cx={`${DOT_RADIUS}px`}
              cy={`${DOT_RADIUS}px`}
              r={`${DOT_RADIUS}px`}
              onPointerDown={(event) => props.onResizeStart?.({ ...point(event), pos })}
            />
          </svg>
        )}
      </For>
      <svg
        class={styles["svg"]}
        width={`${ROT_STROKE}rem`}
        height={`${ROT_LINE_DISTANCE}rem`}
        style={{ left: `calc(${props.width / 2}px - (${ROT_STROKE}rem)/2)`, top: `calc(${RECT_STROKE - DOT_RADIUS}px - ${ROT_LINE_DISTANCE}rem)` }}
      >
        <line
          class={styles["rotLine"]}
          data-testid="transform.rotateLine"
          x1={`${ROT_STROKE / 2}rem`}
          stroke="red"
          stroke-width="3"
          x2={`${ROT_STROKE / 2}rem`}
          y1="0"
          y2={`${ROT_LINE_DISTANCE}rem`}
        />
      </svg>
      <ImgUi
        path="core/buttons/icon/rotate.svg"
        draggable={false}
        host={{
          class: styles["rotButton"],
          "data-testid": "transform.rotate",
          get style() {
            return { width: `${BUTTON_RADIUS * 2}px`, height: `${BUTTON_RADIUS * 2}px`, ...rotateButtonStyle() };
          },
          onPointerDown: (event) => props.onRotateStart?.(point(event)),
        }}
      />
      <Show when={!props.isTransforming && props.hasMenu}>
        <div class={styles["menuBtn"]} style={menuButtonStyle()}>
          {props.menuButton}
        </div>
      </Show>
    </span>
  );
}
