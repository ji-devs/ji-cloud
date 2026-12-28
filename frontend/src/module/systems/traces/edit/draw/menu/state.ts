// Where the menu of a drawn trace stands (components/src/traces/edit/draw/menu/state.rs). Cases: draw.test.ts.
import { getFixedPosPx, getResizeInfo } from "../../../../../../lib/stage";
import { getAabbNoRotationBoundsPx } from "../../../../transform/state";
import type { DrawTrace } from "../trace/state";

/** The width of the menu, in px. */
const MENU_WIDTH = 217;
/** The box is taken this much lower, in px (menu/state.rs:58). */
const SHIFT_Y = 10;

/** get_dom_rect: the box, before its rotation, that the menu is placed under; viewport px. */
export function getMenuTarget(trace: DrawTrace): DOMRect {
  const bounds = getAabbNoRotationBoundsPx(trace.transform, false);
  const [x, y] = getFixedPosPx(getResizeInfo(), bounds.x - bounds.width / 2, bounds.y + SHIFT_Y);
  return new DOMRect(bounds.width > MENU_WIDTH ? x + MENU_WIDTH / 2 : x, y, bounds.width, bounds.height);
}
