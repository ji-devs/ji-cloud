// The transform box of a selected sticker or trace, wired to its state: handles, arrow keys, focus and the menu.
//
// Owns: components/src/transform/dom.rs. The moved thing is not inside the box: both follow the same state.
// The old code took no pointer capture: the window's pointer events end a drag wherever the pointer is.
// Consumers: systems/stickers (sprite, text, embed), systems/traces/edit/draw. No React is reachable from here.
// Cases: transform.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { isForField, keyEventFromDom } from "../../../lib/keyboard";
import { onCapture, onWindowCapture } from "../../../lib/listen";
import { getTurn2d, invertRotationMatrixString } from "../../../lib/math/transform";
import { routedOnCleanup, routedOnSettled } from "../../../lib/routed";
import type { Pair } from "../../../lib/stage";
import { ButtonIcon } from "../../../ui/button-icon/button-icon";
import { MenuContainer } from "../../../ui/menu-container/menu-container";
import { OverlayDrag } from "../../../ui/overlay-drag/overlay-drag";
import { OverlayHandle } from "../../../ui/overlay/overlay-handle";
import { closeMenu, focusWithin, mouseMove, onFocusOut, onTransformKeyDown, onTransformKeyUp, startTrackingAction, stopTrackingAction } from "./actions";
import { px, transformBoxPx, transformPositionStyle, type ResizeLevel, type ScaleFrom, type TransformState } from "./state";
import { TransformBox, type DotPos, type TransformBoxHandle } from "./transform-box";

const SCALE_FROM: Readonly<Record<DotPos, ScaleFrom>> = {
  tl: "TopLeft",
  t: "Top",
  tr: "TopRight",
  l: "Left",
  bl: "BottomLeft",
  b: "Bottom",
  br: "BottomRight",
  r: "Right",
};

/** The width of the menu button in viewport px, and one more: the menu opens beside it, on the left where the right has no room. */
const MENU_TARGET_WIDTH = 33;

export interface TransformProps {
  /** Everything here is read once. */
  state: TransformState;
  resizeLevel: ResizeLevel;
  /** get_menu_contents: called each time the menu opens. Without it there is no menu button. */
  menu?: (() => JSX.Element) | undefined;
  /** The size it is drawn with, in stage px, where the canvas's right edge makes it another than the one its place comes from. The only reactive one. */
  drawnSize?: Pair | null | undefined;
}

export function Transform(props: TransformProps): JSX.Element {
  const { state, resizeLevel, menu } = props;
  const { live, callbacks } = state;
  let box: TransformBoxHandle | undefined;
  const size = (): Pair => {
    if (props.drawnSize != null) return props.drawnSize;
    const { width, height } = transformBoxPx(state);
    return [width, height];
  };

  onWindowCapture("keydown", (event) => onTransformKeyDown(state, keyEventFromDom(event), isForField(event)));
  onWindowCapture("keyup", (event) => onTransformKeyUp(state, keyEventFromDom(event), isForField(event)));
  onWindowCapture("pointerup", (event) => {
    if (event.isPrimary) stopTrackingAction(state);
  });
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) mouseMove(state, event.clientX, event.clientY);
  });
  routedOnSettled(() => {
    live.box = box ?? null;
    // The box takes the focus, so that leaving it is noticed, but not from a field in the sidebar that is being typed in.
    const timer = setTimeout(() => {
      const active = document.activeElement;
      if (!(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) box?.element.focus({ preventScroll: true });
    }, 0);
    return () => clearTimeout(timer);
  });
  routedOnCleanup(() => {
    if (live.box === box) live.box = null;
  });

  const openMenu = (event: MouseEvent): void => {
    if (!(event.currentTarget instanceof Element)) return;
    const { x, y } = event.currentTarget.getBoundingClientRect();
    state.menuPos.set([x, y]);
  };

  return (
    <>
      <TransformBox
        width={size()[0]}
        height={size()[1]}
        turn={getTurn2d(state.transform.signal())}
        isTransforming={state.isTransforming.signal()}
        hasMenu={menu !== undefined}
        isAtRightEdge={props.drawnSize != null}
        resizeLevel={resizeLevel}
        menuButton={
          <ButtonIcon
            icon="circle-kebab-grey"
            host={{
              "data-testid": "transform.menuButton",
              get style() {
                return { display: "block", transform: invertRotationMatrixString(state.transform.signal()) } as const;
              },
              ref: onCapture("click", openMenu),
            }}
          />
        }
        onMoveStart={({ x, y }) => startTrackingAction(state, { kind: "Move" }, x, y)}
        onRotateStart={({ x, y }) => startTrackingAction(state, { kind: "Rotate" }, x, y)}
        onResizeStart={({ pos, x, y }) => startTrackingAction(state, { kind: "Scale", from: SCALE_FROM[pos], lockAspect: !live.altPressed }, x, y)}
        onRectDoubleClick={() => callbacks.onDoubleClick?.()}
        handle={(api) => { box = api; }}
        host={{
          get style() {
            return { display: "block", ...transformPositionStyle(state), width: px(size()[0]), height: px(size()[1]) } as const;
          },
          ref: (element) => element.addEventListener("focusout", () => onFocusOut(state, element), { capture: true, passive: true }),
        }}
      />
      <Show when={menu === undefined ? null : state.menuPos.signal()} keyed>
        {([x, y]) => (
          <OverlayHandle>
            <TransformMenu state={state} target={new DOMRect(x, y, MENU_TARGET_WIDTH, 1)} contents={menu} />
          </OverlayHandle>
        )}
      </Show>
    </>
  );
}

/** The open menu, in the page's overlay container; the user can drag it away. */
function TransformMenu(props: { state: TransformState; target: DOMRect; contents: (() => JSX.Element) | undefined }): JSX.Element {
  const { state, contents } = props;
  let root: HTMLElement | undefined;
  const setUp = (element: HTMLElement): void => {
    root = element;
    state.live.overlayDragElement = element;
  };
  routedOnCleanup(() => {
    if (state.live.overlayDragElement === root) state.live.overlayDragElement = null;
  });
  return (
    <OverlayDrag
      keepInside
      target={props.target}
      onClose={() => closeMenu(state)}
      host={{
        ref: [
          setUp,
          onCapture("focusout", () => {
            if (!focusWithin(root)) state.callbacks.onBlur?.();
          }),
        ],
      }}
    >
      <MenuContainer>{contents?.()}</MenuContainer>
    </OverlayDrag>
  );
}
