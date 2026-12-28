// Escape closes what floats over the page, wherever the focus is, and nothing that lies behind it.
//
// Consumers: ui/dialog, ui/menu-kebab, ui/modal-confirm, ui/page-header, ui/share-asset.
import { onWindowCapture } from "../lib/listen";

/** Call it in a component body. */
export function onEscape(isOpen: () => boolean, close: () => void): void {
  onWindowCapture(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !isOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      close();
    },
    { passive: false },
  );
}
