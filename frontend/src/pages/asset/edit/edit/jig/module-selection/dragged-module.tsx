// The picture that follows the pointer while a module card is dragged
// (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/dom.rs:107-141). Consumer: module-selection.tsx.
import type { JSX } from "@solidjs/web";
import type { ModuleKind } from "../../../../../../contract/index";
import type { Drag } from "../../../../../../lib/drag";
import { onWindowCapture } from "../../../../../../lib/listen";
import { moduleKindAsStr } from "../../../../../../lib/module-kind";
import { ImgUi } from "../../../../../../ui/img-ui/img-ui";
import { moduleIconFallback } from "../../../../../../ui/module-kind/module-kind";
import { drop, type ModuleSelectionState } from "./state";

export interface DraggedModuleProps {
  /** Both read once: a new drag is a new picture. */
  readonly state: ModuleSelectionState;
  readonly drag: Drag<ModuleKind>;
}

export function DraggedModule(props: DraggedModuleProps): JSX.Element {
  const { state, drag } = props;
  const path = `entry/jig/modules/large/${moduleKindAsStr(drag.data)}-hover.svg`;
  onWindowCapture("pointermove", (event) => {
    if (event.isPrimary) drag.update(event.clientX, event.clientY);
  });
  onWindowCapture("pointerup", (event) => {
    if (event.isPrimary) drop(state, drag, event.clientX, event.clientY);
  });
  onWindowCapture("pointercancel", (event) => {
    if (!event.isPrimary) return;
    drag.cancel();
    state.drag.set(null);
  });
  return (
    <ImgUi path={path} fallbackPath={moduleIconFallback(path)} host={{ "data-slot": "dragged", style: { transform: drag.transformSignal() } }} />
  );
}
