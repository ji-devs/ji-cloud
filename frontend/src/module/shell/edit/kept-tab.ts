// The sidebar's open tab over an undo or a redo, which make the whole editor anew.
//
// Consumers: entry/actions.ts and the sidebars with tabs. Cases: groups/design/edit/kind/base/sidebar/step-tabs.test.tsx.
import type { MenuTabKind } from "../../../ui/tabs/state";

let kept: MenuTabKind | undefined;

/** Before the editor is made anew, or undefined to forget it. */
export function keepTab(kind: MenuTabKind | undefined): void {
  kept = kind;
}

/** The kept tab, once, if it is one of these. */
export function takeKeptTab<Kind extends MenuTabKind>(kinds: readonly Kind[]): Kind | undefined {
  const found = kinds.find((kind) => kind === kept);
  if (found !== undefined) kept = undefined;
  return found;
}
