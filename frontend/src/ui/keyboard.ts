// What elements that are no <button> or <dialog> need to be used with the keyboard.
//
// Consumers: ui/menu-kebab, ui/menu-line, ui/modal-confirm. Cases: keyboard.test.ts.
import { addWindowListener } from "../lib/listen";
import { routedOnCleanup, routedOnSettled } from "../lib/routed";

/** Enter and Space press the element, as they do a <button>. For a tabindex of 0. */
export function pressWithKey(event: KeyboardEvent & { readonly currentTarget: HTMLElement }): void {
  if ((event.key !== "Enter" && event.key !== " ") || event.target !== event.currentTarget) return;
  event.preventDefault();
  event.currentTarget.click();
}

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select, textarea, [tabindex='0']";

/**
 * While the calling component is there, the focus is in `element`; then it goes back to where it was. `isOnTop` is false
 * while something lies over it that has the focus.
 */
export function holdFocus(element: () => HTMLElement | undefined, isOnTop: () => boolean = () => true): void {
  let before: Element | null = null;
  let stop: (() => void) | undefined;
  routedOnSettled(() => {
    const box = element();
    if (box === undefined) return;
    before = document.activeElement;
    // Apart from the drawing: the field that loses the focus may save what was typed.
    queueMicrotask(() => box.focus());
    stop = addWindowListener(
      "keydown",
      (event) => {
        if (event.key !== "Tab" || !isOnTop()) return;
        const inside = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
        const at = document.activeElement === box ? -1 : inside.findIndex((one) => one === document.activeElement);
        const isInside = box.contains(document.activeElement);
        const next = event.shiftKey ? (at <= 0 ? inside.at(-1) : undefined) : at === inside.length - 1 || !isInside ? inside[0] : undefined;
        if (next === undefined) return;
        event.preventDefault();
        next.focus();
      },
      { capture: true, passive: false },
    );
  });
  routedOnCleanup(() => {
    stop?.();
    const last = before;
    queueMicrotask(() => {
      if (last instanceof HTMLElement && last.isConnected) last.focus();
    });
  });
}
