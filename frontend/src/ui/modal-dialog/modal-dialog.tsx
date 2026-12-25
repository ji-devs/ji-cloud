// A <dialog> over a tinted layer, above everything on the page but outside the browser's top layer, so widgets that
// attach to the body (the Google Maps suggestions) can still cover it.
//
// Owns: the dialog! macro (utils/src/quick_elements.rs:3-55). Consumers: ui/paywall-dialog, the QR dialog, the community
// and settings dialogs. Cases: modal-dialog.test.tsx, ui/paywall-dialog/paywall-dialog.test.tsx.
import type { JSX } from "@solidjs/web";
import { openDialog } from "../../lib/dialog";
import { onCapture, onWindow } from "../../lib/listen";
import { routedOnSettled } from "../../lib/routed";

export interface ModalDialogProps {
  children?: JSX.Element;
  /** A click on the layer beside the dialog, or Escape. */
  onCancel?: (() => void) | undefined;
  class?: string | undefined;
  /** A click anywhere in the dialog, in the bubble phase (the callers' EventOptions::bubbles()). */
  onClick?: ((event: MouseEvent) => void) | undefined;
  /** Its fields stood in the tree of the dialog itself in Lit, slotted into elements not rendered yet: Safari opens it in the first one. */
  focusesField?: boolean | undefined;
}

/**
 * Legacy behavior: utils/src/quick_elements.rs:33-36 (PB-C2-dialog-webkit-first-field): Safari, unlike Chrome and Firefox,
 * gives the focus to a slotted field that is not rendered yet. The frame around it does not notice, so it shows no ring
 * until the focus has left the field and come back (data-unseen-focus, ui/input-wrapper).
 */
function focusFirstField(dialog: HTMLDialogElement): void {
  if (!navigator.vendor.startsWith("Apple")) return;
  const field = dialog.querySelector<HTMLElement>("input:not([type=file]), textarea");
  const frame = field?.closest('[data-component="InputWrapper"]');
  frame?.setAttribute("data-unseen-focus", "");
  field?.addEventListener("blur", () => frame?.removeAttribute("data-unseen-focus"), { once: true });
  field?.focus();
}

export function ModalDialog(props: ModalDialogProps): JSX.Element {
  let dialog: HTMLDialogElement | undefined;
  routedOnSettled(() => {
    if (dialog === undefined) return;
    openDialog(dialog, "show");
    if (props.focusesField ?? false) focusFirstField(dialog);
  });
  onWindow("keydown", (event) => {
    // One that closed something in the dialog, such as a list, was meant for that.
    if (event.key === "Escape" && !event.defaultPrevented) props.onCancel?.();
  });
  return (
    <div style={{ position: "fixed", inset: "0", "z-index": "10000" }}>
      <div style={{ position: "fixed", inset: "0", "background-color": "#d8e7facc" }} ref={onCapture("click", () => props.onCancel?.())} />
      <dialog
        ref={dialog}
        class={props.class}
        style={{
          "border-style": "none",
          padding: "0",
          // In the middle without a transform, by which the lists of its fields would be placed.
          inset: "0",
          margin: "auto",
          width: "fit-content",
          height: "fit-content",
          "border-radius": "16px",
          "box-shadow": "0 3px 6px 0 rgba(0, 0, 0, 0.16)",
          position: "fixed",
          "z-index": "1",
        }}
        onClick={(event) => props.onClick?.(event)}
      >
        {props.children}
      </dialog>
    </div>
  );
}
