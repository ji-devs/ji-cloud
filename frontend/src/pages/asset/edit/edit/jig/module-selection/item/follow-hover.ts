// The pointerenter and pointerleave listeners of a module card and of its badges
// (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/item/dom.rs:19-24, 36-41, 81-86).
//
// Consumers: module-selection-item.tsx, module-badge.tsx. Cases: module-selection-item.test.tsx.
import { onCapture } from "../../../../../../../lib/listen";
import type { Mutable } from "../../../../../../../lib/mutable";

/** Whether the pointer is on the element or on anything in it. */
export function followHover(host: Element, hover: Mutable<boolean>): void {
  const follow = (value: boolean) => (event: PointerEvent): void => {
    if (event.target === host) hover.set(value);
  };
  onCapture("pointerenter", follow(true))(host);
  onCapture("pointerleave", follow(false))(host);
}
