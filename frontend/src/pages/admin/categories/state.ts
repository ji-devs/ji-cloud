// The category tree as the page edits it (admin/src/categories/state.rs). Consumers: categories.tsx, category-row.tsx,
// actions.ts. Cases: categories.test.tsx.
import type { Category as DbCategory, CategoryId } from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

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
  /**
   * Legacy behavior: one loader for every request, so a second one drops the answer of the first: a category created just
   * before does not show until the page loads again (categories/actions.rs:27,102, PB-Q-admin-media-56).
   */
  readonly loader: AsyncLoader;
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

export const fromDb = ({ id, name, children }: DbCategory): Category => createCategory(id, name, (children ?? []).map(fromDb), false);

export function createCategoriesState(): CategoriesState {
  return { categories: createMutable<readonly Category[]>([]), deleting: createMutable<CategoryRowState | null>(null), loader: createAsyncLoader() };
}
