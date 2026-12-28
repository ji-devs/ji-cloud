// The sidebar of a design editor, as its steps share it: the base and the open tab, which the shell reads for its tips.
//
// Owns: entry/module/<kind>/edit/src/base/sidebar/state.rs, the same in every design kind but Drag & Drop, which adds the
// phases of its stage (kinds/drag-drop/edit/base/sidebar/state.ts).
// Consumers: ./sidebar.tsx, ./sidebar-board.tsx, the steps, ../actions.ts.
import { createMutable, type Mutable } from "../../../../../../../lib/mutable";
import type { MenuTabKind } from "../../../../../../../ui/tabs/state";

export interface SidebarState<Base> {
  readonly base: Base;
  readonly tabKind: Mutable<MenuTabKind | undefined>;
}

export function createSidebarState<Base>(base: Base): SidebarState<Base> {
  return { base, tabKind: createMutable<MenuTabKind | undefined>(undefined) };
}
