// The handle that drags a row of a list (ReorderRow::grip of frontend/apps/crates/utils/src/reorder.rs:759-808).
// Consumers: the JIG editor's sidebar. The gesture is lib/reorder.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import type { ReorderRow } from "../../lib/reorder";

const STR_LABEL = "Drag to reorder; use the menu to move with a keyboard";
const STR_TITLE = "Drag to reorder";
const STR_GRIP = "⠿";

const GRIP_STYLE = {
  "touch-action": "none",
  "user-select": "none",
  cursor: "grab",
  border: "0",
  background: "transparent",
  color: "var(--main-blue)",
  "font-size": "20px",
  padding: "0 4px",
  "min-width": "24px",
  height: "24px",
} as const;

export interface ReorderGripProps {
  readonly row: ReorderRow;
  /** The data-slot of the button. */
  readonly slot?: string | undefined;
}

export function ReorderGrip(props: ReorderGripProps): JSX.Element {
  // A press or a click on the handle reaches nothing else.
  const swallow = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  const attach = (button: HTMLButtonElement): void => {
    onCapture("dragstart", swallow, { passive: false })(button);
    onCapture("click", swallow, { passive: false })(button);
    onCapture(
      "pointerdown",
      (event) => {
        event.stopPropagation();
        props.row.start(button, event);
      },
      { passive: false },
    )(button);
  };
  return (
    <button ref={attach} type="button" form="" aria-label={STR_LABEL} title={STR_TITLE} data-slot={props.slot} style={GRIP_STYLE}>
      {STR_GRIP}
    </button>
  );
}
