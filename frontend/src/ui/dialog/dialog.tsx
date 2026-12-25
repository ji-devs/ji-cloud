// A dialog centred over a light layer that covers the window, shown in the page's OverlayContainer.
//
// Owns: components/src/dialog/dom.rs. Consumers: the profile image editor, the community pages.
// Cases: dialog.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../lib/listen";
import { DialogBackdrop } from "../dialog-backdrop/dialog-backdrop";
import { OverlayContent } from "../overlay-content/overlay-content";
import { OverlayHandle } from "../overlay/overlay-handle";

export interface DialogProps {
  /** Built in the overlay layer, not in place. */
  children?: JSX.Element;
  /** A click on the layer itself, beside the dialog. Without it such a click does nothing. */
  onClose?: (() => void) | undefined;
}

export function Dialog(props: DialogProps): JSX.Element {
  // Legacy behavior: components/src/dialog/dom.rs:18-20 (PB-Q-_shared-chrome-50): the overlay has no target, so it is
  // not placed; the backdrop fills the window by itself.
  return (
    <span>
      <OverlayHandle>
        <OverlayContent contentAnchor="mm">
          <DialogBackdrop
            host={{
              ref: onCapture("click", (event) => {
                if (event.target === event.currentTarget) props.onClose?.();
              }),
            }}
          >
            {props.children}
          </DialogBackdrop>
        </OverlayContent>
      </OverlayHandle>
    </span>
  );
}
