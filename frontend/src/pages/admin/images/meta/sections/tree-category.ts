// The category tree as the image page shows it (admin/src/images/meta/sections/common/categories.rs).
//
// Owns: TreeCategory, treeFrom, setExpanded, isAllExpanded, isSelectedBelow. Consumers: meta/{state,actions}.ts, the categories section and
// the report.
import type { Category, CategoryId } from "../../../../../contract/index";
import { createMutable, type Mutable } from "../../../../../lib/mutable";

export interface TreeCategory {
  readonly id: CategoryId;
  readonly name: string;
  readonly expanded: Mutable<boolean>;
  readonly children: readonly TreeCategory[];
}

export const treeFrom = ({ id, name, children }: Category): TreeCategory => ({ id, name, expanded: createMutable(false), children: (children ?? []).map(treeFrom) });

/** Opens or closes the category and all below it. */
export function setExpanded(category: TreeCategory, isExpanded: boolean): void {
  category.expanded.set(isExpanded);
  for (const child of category.children) setExpanded(child, isExpanded);
}

/** Whether the category and all below it are open, as far as they have something to show; a tracked read. */
export const isAllExpanded = ({ children, expanded }: TreeCategory): boolean => children.length === 0 || (expanded.signal() && children.every(isAllExpanded));

/** Whether the category or one below it is in the set. */
export function isSelectedBelow(selected: ReadonlySet<CategoryId>, category: TreeCategory): boolean {
  return selected.has(category.id) || category.children.some((child) => isSelectedBelow(selected, child));
}
