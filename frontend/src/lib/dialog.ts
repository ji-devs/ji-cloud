// Opening a <dialog> without giving the focus to one of its controls.
//
// Owns: openDialog. Every button of the old dialogs sat in the shadow root of an element that had not rendered yet when
// after_inserted opened the dialog (utils/src/quick_elements.rs:33-36, components/src/confirm/mod.rs:47-50), so the
// browser found nothing to focus and focused the dialog itself: Enter did nothing until the first Tab. A dialog whose old
// version had a control of its own, outside any custom element, must not use this (in Chrome: pages/admin/image-table);
// one whose own <input> was slotted into such an element differs in Safari only (ui/modal-dialog, focusesField).
// Consumers: ui/modal-dialog, ui/confirm, pages/admin/image-table (Firefox and Safari), pages/admin/locale.
// Cases: dialog.test.ts.
export function openDialog(dialog: HTMLDialogElement, open: "show" | "showModal"): void {
  const contents = [...dialog.children].filter((element) => !element.hasAttribute("inert"));
  // An inert element cannot take the focus. The autofocus attribute on the dialog would do, but not in Chromium.
  for (const element of contents) element.setAttribute("inert", "");
  try {
    dialog[open]();
  } finally {
    for (const element of contents) element.removeAttribute("inert");
  }
}
