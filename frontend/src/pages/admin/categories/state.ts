// The category tree as the page edits it (admin/src/categories/state.rs). Consumers: categories.tsx, category-row.tsx,
// actions.ts. Cases: categories.test.tsx.
import type { Category as DbCategory, CategoryId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { createTasks, type Tasks } from "../tasks";

export interface Category {
  readonly id: CategoryId;
  readonly name: Mutable<string>;
  readonly children: Mutable<readonly Category[]>;
  readonly expanded: Mutable<boolean>;
  /** Set to true to open the name's field, which closes by itself. */
  readonly editing: Mutable<boolean>;
}

export interface CategoriesState {
  readonly categories: Mutable<readonly Category[]>;
  /** The category the question is asked about. */
  readonly deleting: Mutable<CategoryRowState | null>;
  /** Of the tree itself. */
  readonly loader: AsyncLoader;
  /** Of every change. */
  readonly tasks: Tasks;
  /** The tree could not be loaded. */
  readonly isFailed: Mutable<boolean>;
}

export interface CategoryRowState {
  readonly parent: Category | null;
  readonly category: Category;
  readonly state: CategoriesState;
  closeMenu: () => void;
}

export function createCategory(id: CategoryId, name: string, children: readonly Category[], editing: boolean): Category {
  return { id, name: createMutable(name), children: createMutable(children), expanded: createMutable(false), editing: createMutable(editing) };
}

/** Whether the category and all below it are open, as far as they have something to show; a tracked read. */
export const isAllExpanded = ({ children, expanded }: Category): boolean =>
  children.signal().length === 0 || (expanded.signal() && children.signal().every(isAllExpanded));

export const fromDb = ({ id, name, children }: DbCategory): Category => createCategory(id, name, (children ?? []).map(fromDb), false);

export function createCategoriesState(): CategoriesState {
  return { categories: createMutable<readonly Category[]>([]), deleting: createMutable<CategoryRowState | null>(null), loader: createAsyncLoader(), tasks: createTasks(), isFailed: createMutable(false) };
}
