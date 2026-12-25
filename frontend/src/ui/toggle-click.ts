// The click that opens and closes a popup which also closes by itself on a mousedown outside it: the mousedown of a click
// on what opened it has closed it already, so the click must not open it again.
//
// Consumers: ui/menu-kebab, ui/jigzi-help, ui/share-asset.
import { onCapture } from "../lib/listen";

/** A ref for what opens the popup. `toggle` gets whether to open it now. */
export function onToggleClick(isOpen: () => boolean, toggle: (open: boolean) => void): (element: Element) => void {
  // Undefined without a mousedown: a click by keyboard or script.
  let wasOpen: boolean | undefined;
  const mouseDown = onCapture("mousedown", () => { wasOpen = isOpen(); });
  // A press that was dragged away from it ends without a click.
  const leave = onCapture("mouseleave", () => { wasOpen = undefined; });
  const click = onCapture("click", () => {
    const open = wasOpen ?? isOpen();
    wasOpen = undefined;
    toggle(!open);
  });
  return (element) => {
    mouseDown(element);
    leave(element);
    click(element);
  };
}
