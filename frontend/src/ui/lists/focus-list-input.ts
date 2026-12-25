// Moving the focus between the cells of the word lists with Enter (focusInput of the two list inputs).
//
// Owns: elements/src/module/_common/edit/widgets/lists/single/single-list-input.ts:67-71 and dual/dual-list-input.ts:71-75.
// Consumers: ./sidebar-widget-single-list-input.tsx, ./sidebar-widget-dual-list-input.tsx.
// Cases: lists.test.tsx.

/** Focuses the field of `cell` and scrolls it just into view. Does nothing when `cell` is no `component`. */
export function focusListInput(cell: Element | null | undefined, component: string): void {
  if (!(cell instanceof HTMLElement) || cell.dataset["component"] !== component) return;
  const field = cell.querySelector<HTMLElement>("input, textarea");
  field?.focus();
  field?.scrollIntoView({ block: "nearest" });
}
