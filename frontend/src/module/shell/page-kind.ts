// The page element a module editor or player puts its content in, by phase and step.
//
// Owns: ModulePageKind (components/src/module/_common/page_kind.rs), shared by shell/edit/entry/entry.tsx and
// shell/play/entry/entry.tsx, which render the ui/module-page-* component of each kind.
// Cases: page-kind.test.ts.

export type ModulePageKind = "Empty" | "GridPlain" | "GridResize" | "GridResizeScrollable" | "GridResizePreview" | "Iframe";

/** is_resize: the page content is rendered only after the page's first resize report. */
export function isResizePage(kind: ModulePageKind): boolean {
  return kind === "GridResize" || kind === "GridResizeScrollable" || kind === "GridResizePreview" || kind === "Iframe";
}

/** add_scrollable_attribute. */
export function isScrollablePage(kind: ModulePageKind): boolean {
  return kind === "GridResizeScrollable";
}
