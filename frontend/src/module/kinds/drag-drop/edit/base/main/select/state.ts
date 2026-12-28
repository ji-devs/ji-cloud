// The items as the teacher chooses which ones students can drag (the Select and Audio tabs).
//
// Owns: entry/module/drag-drop/edit/src/base/main/select/state.rs; its unused _item_kinds is left out.
// Consumers: select.tsx, ../../sidebar. Cases: ../main.test.tsx.
import type { Base, Item } from "../../state";

export interface MainSelect {
  readonly base: Base;
  readonly items: readonly SelectItem[];
}

export interface SelectItem {
  readonly item: Item;
  readonly index: number;
}

/** MainSelect::new: the items as they are now; the list does not change while they are shown. */
export function createMainSelect(base: Base): MainSelect {
  return { base, items: base.stickers.list.get().map((item, index) => ({ item, index })) };
}

/** is_selected: reactive. */
export function isItemSelected(state: MainSelect, index: number): boolean {
  return state.base.dragItemSelectedIndex.signal() === index;
}
