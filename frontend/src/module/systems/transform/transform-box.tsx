// The frame with its handles around the selected thing: dashed sides, resize dots, the rotate button and the menu button.
//
// Owns: elements/src/module/_common/edit/widgets/transform/box.ts. It only reports where a pointer went down.
// Consumers: transform.tsx. Cases: transform.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { createMutable } from "../../../lib/mutable";
import { noSelection } from "../../../lib/no-selection";
import { routedEffect, routedOnCleanup } from "../../../lib/routed";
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
/** How long the menu button is away until the dots are measured, in ms. */
const MENU_BUTTON_DELAY = 1000;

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
  isTransforming: boolean;
  hasMenu: boolean;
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
  const dots = new Map<DotPos, SVGSVGElement>();
  const menuButtonDot = createMutable<DotPos>("tr");
  const isMenuButtonAway = createMutable(true);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const dotRect = (pos: DotPos): DOMRect | undefined => {
    const dot = dots.get(pos);
    return dot?.isConnected === true ? dot.getBoundingClientRect() : undefined;
  };
  /** The menu button goes to the highest dot on the screen, to the right one of two at the same height. */
  const updateMenuButton = (): void => {
    isMenuButtonAway.setNeq(true);
    clearTimeout(timer);
    timer = setTimeout(() => {
      let best: { readonly pos: DotPos; readonly rect: DOMRect } | undefined;
      for (const pos of DOTS) {
        const rect = dotRect(pos);
        if (rect === undefined) continue;
        if (best === undefined || rect.y < best.rect.y || (rect.y === best.rect.y && rect.x > best.rect.x)) best = { pos, rect };
      }
      if (best !== undefined) menuButtonDot.setNeq(best.pos);
      isMenuButtonAway.setNeq(false);
    }, MENU_BUTTON_DELAY);
  };
  routedOnCleanup(() => clearTimeout(timer));
  // At the start, and at the start of each drag; the wait goes on when the drag ends sooner.
  routedEffect(
    () => props.isTransforming,
    (isTransforming, before) => {
      if (before === undefined || isTransforming) updateMenuButton();
    },
  );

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
  /** Where a 32px button stands above a dot. */
  const aboveDot = (pos: DotPos): JSX.CSSProperties => {
    const [x] = position(pos);
    return {
      left: `calc(${x}px - ${BUTTON_RADIUS}px + ${DOT_RADIUS}px)`,
      top: `calc(${RECT_STROKE}px - ${BUTTON_RADIUS * 3}px - ${DOT_RADIUS}px)`,
    };
  };
  const point = (event: MouseEvent): TransformBoxPoint => ({ x: event.clientX, y: event.clientY });

  const middle = `${RECT_STROKE / 2}px`;
  const horizontal = (top: () => number): JSX.Element => (
    <svg class={styles["svg"]} width={`${props.width}px`} height={`${RECT_STROKE}px`} style={{ left: `${-RECT_STROKE}px`, top: `${top()}px` }}>
      <line class={styles["rectLine"]} x1="0" y1={middle} x2={`${props.width}px`} y2={middle} />
    </svg>
  );
  // Legacy behavior: the side lines are as long as the box is wide, so on a box higher than wide they stop short
  // (elements/src/module/_common/edit/widgets/transform/box.ts:324,336, PB-Q-shared-board-514).
  const vertical = (left: () => number): JSX.Element => (
    <svg class={styles["svg"]} width={`${RECT_STROKE}px`} height={`${props.height}px`} style={{ left: `${left()}px`, top: `${-RECT_STROKE}px` }}>
      <line class={styles["rectLine"]} y1="0" x1={middle} y2={`${props.width}px`} x2={middle} />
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
            ref={(element) => { dots.set(pos, element); }}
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
            return { width: `${BUTTON_RADIUS * 2}px`, height: `${BUTTON_RADIUS * 2}px`, ...aboveDot("t") };
          },
          onPointerDown: (event) => props.onRotateStart?.(point(event)),
        }}
      />
      <Show when={!props.isTransforming && props.hasMenu && !isMenuButtonAway.signal()}>
        <div class={styles["menuBtn"]} style={aboveDot(menuButtonDot.signal())}>
          {props.menuButton}
        </div>
      </Show>
    </span>
  );
}
