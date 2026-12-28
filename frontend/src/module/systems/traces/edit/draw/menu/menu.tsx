// The menu under a drawn trace: its shape, confirm and cancel (components/src/traces/edit/draw/menu/dom.rs).
// Consumer: edit/draw/draw.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { untrack } from "solid-js";
import { onCapture } from "../../../../../../lib/listen";
import { ButtonIcon } from "../../../../../../ui/button-icon/button-icon";
import { OverlayDrag } from "../../../../../../ui/overlay-drag/overlay-drag";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { cancelDrawing, finishDrawing, shapeEllipse, shapeFree, shapeRect } from "../actions";
import { hasReshapeOptions, type DrawState } from "../state";
import { getMenuTarget } from "./state";
import { TraceEditReshapeMenu } from "./trace-edit-reshape-menu";
import { TraceEditReshapeMenuBtn } from "./trace-edit-reshape-menu-btn";

const MARGIN_Y = 24;

export interface DrawMenuProps {
  /** Read once. */
  state: DrawState;
}

export function DrawMenu(props: DrawMenuProps): JSX.Element {
  const state = untrack(() => props.state);
  const target = getMenuTarget(state.trace);
  const visible = (isVisible: boolean): JSX.CSSProperties => ({ display: isVisible ? undefined : "none" });
  const hasOptions = () => hasReshapeOptions(state);
  const option = (reshape: (draw: DrawState) => void) => ({
    ref: onCapture("click", () => reshape(state)),
    "data-testid": "traces.reshape",
    get style() {
      return visible(hasOptions());
    },
  });
  return (
    <span>
      <OverlayHandle>
        <OverlayDrag target={target} targetAnchor="bm" contentAnchor="tl" marginY={MARGIN_Y}>
          <TraceEditReshapeMenu
            noGap={!hasOptions()}
            host={{ "data-testid": "traces.reshapeMenu", style: visible(!state.trace.transform.isTransforming.signal()) }}
            close={
              <ButtonIcon
                icon="circle-x-blue"
                host={{ ref: onCapture("click", () => cancelDrawing(state)), "data-slot": "close", "data-testid": "traces.reshapeCancel", style: visible(hasOptions()) }}
              />
            }
          >
            <TraceEditReshapeMenuBtn kind="free" host={option(shapeFree)} />
            <TraceEditReshapeMenuBtn kind="rect" host={option(shapeRect)} />
            <TraceEditReshapeMenuBtn kind="ellipse" host={option(shapeEllipse)} />
            <TraceEditReshapeMenuBtn
              kind="confirm"
              bothSidesRounded={!hasOptions()}
              host={{ ref: onCapture("click", () => finishDrawing(state)), "data-testid": "traces.reshape" }}
            />
          </TraceEditReshapeMenu>
        </OverlayDrag>
      </OverlayHandle>
    </span>
  );
}
