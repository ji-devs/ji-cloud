// The pointerenter and pointerleave listeners of a module card and of its badges
// (frontend/apps/crates/entry/asset/edit/src/edit/jig/module_selection/item/dom.rs:19-24, 36-41, 81-86).
//
// Consumers: module-selection-item.tsx, module-badge.tsx. Cases: module-selection-item.test.tsx.
import { onCapture } from "../../../../../../../lib/listen";
import type { Mutable } from "../../../../../../../lib/mutable";

/**
 * The listeners are in the capture phase, so they also get the events of the pictures given to the element: from a
 * badge or the big picture to the card's text the card is left, although the pointer is still on it. Elements of the
 * card itself were in its shadow tree, which these events do not leave (Chromium sends them without `composed`).
 */
export function followHover(host: Element, hover: Mutable<boolean>): void {
  const follow = (value: boolean) => (event: PointerEvent): void => {
    if (event.target === host || (event.target instanceof Element && event.target.hasAttribute("data-slot"))) hover.set(value);
  };
  onCapture("pointerenter", follow(true))(host);
  onCapture("pointerleave", follow(false))(host);
}
