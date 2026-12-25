// The Enter key in the fields of a page whose button isn't in a form: does what the button does.
//
// Owns: onEnter. Consumers: login, registration, the page for a new password. Cases: router.test.tsx.
import { onCapture } from "../../lib/listen";

/** A ref of the box around the fields. Enter on one of its buttons stays that button's. */
export function onEnter(submit: () => void): (element: Element) => void {
  return onCapture("keydown", ({ key, target, repeat, isComposing }) => {
    if (key === "Enter" && !repeat && !isComposing && target instanceof HTMLInputElement) submit();
  });
}
