// The outline of a trace in the editor: it selects, moves and opens the menu (components/src/traces/edit/select/select_box/dom.rs).
// Consumer: edit/select/select.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show, untrack } from "solid-js";
import { unwrapJi } from "../../../../../../lib/crash";
import { onCapture, onWindowCapture } from "../../../../../../lib/listen";
import { denormalizeBounds, type Bounds } from "../../../../../../lib/math/bounds";
import { noSelection } from "../../../../../../lib/no-selection";
import { emitted, routedEffect, routedMemo } from "../../../../../../lib/routed";
import { getFixedPosPx, resizeInfo, type ResizeInfo } from "../../../../../../lib/stage";
import { BoxOutline } from "../../../../../../ui/box-outline/box-outline";
import { ButtonIcon } from "../../../../../../ui/button-icon/button-icon";
import { MenuContainer } from "../../../../../../ui/menu-container/menu-container";
import { OverlayDrag } from "../../../../../../ui/overlay-drag/overlay-drag";
import { OverlayHandle } from "../../../../../../ui/overlay/overlay-handle";
import { AudioPlayerButton } from "../../../../../../ui/player-button/player-button";
import { changeTraceTransform, selectTrace } from "../../actions";
import type { EditSelectTrace, TracesEditState } from "../../state";
import { resetBounds, startDrag, tryEndDrag, tryMoveDrag } from "./actions";
import { SelectBoxMenu } from "./menu/menu";
import type { SelectBoxState } from "./state";

/** px between the left of the kebab button and the menu, which opens on the button's left where the right has no room. */
const MENU_TARGET_WIDTH = 33;

export interface SelectBoxProps {
  parent: TracesEditState;
  /** The trace and the stage are read once. */
  trace: EditSelectTrace;
  index: number;
  info: ResizeInfo;
}

export function SelectBox(props: SelectBoxProps): JSX.Element {
  const { parent, trace, info } = untrack(() => ({ parent: props.parent, trace: props.trace, info: props.info }));
  const box = trace.selectBox;
  // After the shape has its new transform.
  routedEffect(
    () => [resizeInfo(), box.transformOverride.signal()] as const,
    ([current]) => resetBounds(box, current),
  );

  // Both memos give a new object whenever the selection is set or the trace moves in the list, and what they show is
  // then built again.
  // Legacy behavior: components/src/traces/edit/select/select_box/dom.rs:48 (PB-T107-trace-selection-stops-audio): so a
  // trace gets a new play button when another trace is selected, and its sound plays on without one to stop it.
  const menu = routedMemo(() => {
    const pos = box.menuPos.signal();
    return parent.selectedIndex.signal() === props.index && pos !== null ? { pos } : null;
  });
  const hasBounds = routedMemo(() => box.bounds.signal() !== null);
  // Nothing before the shape is measured: the outline has no place then (select_box/dom.rs:100 unwraps it).
  const outline = routedMemo(() => {
    const isSelected = parent.selectedIndex.signal() === props.index;
    return hasBounds() ? { isSelected, index: props.index } : null;
  });

  return (
    <span>
      <Show when={emitted(menu)} keyed>
        {({ pos }) => (
          <span>
            <OverlayHandle>
              <OverlayDrag keepInside target={new DOMRect(pos[0], pos[1], MENU_TARGET_WIDTH, 1)} onClose={() => box.menuPos.set(null)}>
                <MenuContainer>
                  <SelectBoxMenu state={parent} index={props.index} />
                </MenuContainer>
              </OverlayDrag>
            </OverlayHandle>
          </span>
        )}
      </Show>
      <Show when={emitted(outline)} keyed>
        {({ isSelected, index }) =>
          isSelected ? (
            <SelectedOutline trace={trace} info={info} onMoved={(transform) => changeTraceTransform(parent, index, transform)} />
          ) : (
            <BoxOutline
              lineHidden
              bounds={boundsPx(box, info)}
              clickArea={{ ref: [noSelection, onCapture("click", () => selectTrace(parent, index))] }}
              topLeft={{ children: <TraceAudio trace={trace} /> }}
              host={{ "data-testid": "traces.outline" }}
            />
          )
        }
      </Show>
    </span>
  );
}

const NO_BOUNDS: Bounds = { x: 0, y: 0, width: 0, height: 0, invertY: true };

function boundsPx(box: SelectBoxState, info: ResizeInfo): Bounds {
  return denormalizeBounds(box.bounds.signal() ?? NO_BOUNDS, info);
}

function TraceAudio(props: { trace: EditSelectTrace }): JSX.Element {
  return <Show when={props.trace.audio}>{(audio) => <AudioPlayerButton audio={audio()} />}</Show>;
}

interface SelectedOutlineProps {
  /** All are read once. */
  trace: EditSelectTrace;
  info: ResizeInfo;
  onMoved: (transform: EditSelectTrace["transform"]) => void;
}

function SelectedOutline(props: SelectedOutlineProps): JSX.Element {
  const { trace, info, onMoved } = untrack(() => ({ trace: props.trace, info: props.info, onMoved: props.onMoved }));
  const box = trace.selectBox;
  onWindowCapture("pointermove", (event) => tryMoveDrag(box, event.clientX, event.clientY));
  onWindowCapture("pointerup", () => {
    const transform = tryEndDrag(box);
    if (transform !== undefined) onMoved(transform);
  });
  const openMenu = (): void => {
    const bounds = denormalizeBounds(unwrapJi(box.bounds.get()), info);
    box.menuPos.set(getFixedPosPx(info, bounds.x + bounds.width, bounds.y));
  };
  return (
    <BoxOutline
      bounds={boundsPx(box, info)}
      clickArea={{ style: { "touch-action": "none" }, ref: [noSelection, onCapture("pointerdown", (event) => startDrag(box, event.clientX, event.clientY))] }}
      topRight={{ children: <ButtonIcon icon="circle-kebab-grey" host={{ ref: onCapture("click", openMenu), "data-testid": "traces.menuButton" }} /> }}
      topLeft={{ children: <TraceAudio trace={trace} /> }}
      host={{ "data-testid": "traces.outline" }}
    />
  );
}
