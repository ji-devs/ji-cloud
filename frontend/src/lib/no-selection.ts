// Pointer surfaces that select no text: a press takes the page's selection away, and a drag from there starts none.
//
// Preventing the press would do that too, but it would also keep the focus away. Each engine needs its own part:
//   - the selection is dropped before the browser sees the press, because a press on selected content would start the
//     browser's own drag of it, which ends the pointer events and so loses the change the user is making;
//   - Firefox starts a selection without a selectstart event, so user-select is none;
//   - Safari starts one also where user-select is none, so selectstart is prevented.
// Consumers: the transform box, the outlines and traces of the board editors. Cases: no-selection.test.ts.

/** A ref. It has no removal, because the listeners go with their element. */
export function noSelection(element: HTMLElement | SVGElement): void {
  element.style.setProperty("-webkit-user-select", "none");
  element.style.setProperty("user-select", "none");
  element.addEventListener("mousedown", () => document.getSelection()?.removeAllRanges(), { capture: true });
  element.addEventListener("selectstart", (event) => event.preventDefault());
}
