// The lines of a selected trace's menu (components/src/traces/edit/select/select_box/menu/dom.rs).
// Consumer: select-box.tsx. Cases: edit.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../../../../lib/listen";
import { MenuLine, type MenuLineIcon } from "../../../../../../../ui/menu-line/menu-line";
import { deleteTrace, duplicateTrace, startDraw } from "../../../actions";
import type { TracesEditState } from "../../../state";

export interface SelectBoxMenuProps {
  state: TracesEditState;
  /** The trace's place in the list now. */
  index: number;
}

export function SelectBoxMenu(props: SelectBoxMenuProps): JSX.Element {
  const line = (icon: MenuLineIcon, action: () => void): JSX.Element => (
    <MenuLine icon={icon} host={{ ref: onCapture("click", action), "data-testid": "board.menuLine", "data-icon": icon }} />
  );
  return (
    <div>
      {line("edit", () => startDraw(props.state, props.index, null))}
      {line("duplicate", () => duplicateTrace(props.state, props.index))}
      {line("delete", () => deleteTrace(props.state, props.index))}
    </div>
  );
}
