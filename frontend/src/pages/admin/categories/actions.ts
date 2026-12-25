// The requests of the categories page (admin/src/categories/actions.rs). Consumers: categories.tsx, category-row.tsx.
// Cases: categories.test.tsx.
//
// Legacy behavior: every failure is one line in the console: the page shows nothing, and a new name or order stays on it
// although it was not saved (categories/actions.rs:43-45,130-132,219-221,240-242,262-264, PB-Q-admin-media-33).
import type { UpdateCategoryRequest } from "../../../contract/index";
import { unwrapJi } from "../../../lib/crash";
import type { Mutable } from "../../../lib/mutable";
import { logInfo } from "../images/log";
import { createCategory, fromDb, type CategoriesState, type Category, type CategoryRowState } from "./state";

const STR_NEW_CATEGORY_NAME = "New Category";

export function toggleExpandAll(category: Category, isExpanded: boolean): void {
  category.expanded.set(isExpanded);
  for (const child of category.children.get()) toggleExpandAll(child, isExpanded);
}

export function loadCategories({ loader, categories }: CategoriesState): void {
  loader.load(async (run, client) => {
    const answer = await run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" }));
    if (answer.ok) categories.set(answer.value.categories.map(fromDb));
    else logInfo("err!");
  });
}

/** The list the category is in, itself included. */
const siblingsOf = ({ parent, state }: CategoryRowState): Mutable<readonly Category[]> => (parent === null ? state.categories : parent.children);

/** Legacy behavior: a category added below a closed one is not seen (categories/actions.rs:107-124, PB-Q-admin-media-34). */
export function addCategory({ loader, categories }: CategoriesState, parent: Category | null): void {
  loader.load(async (run, client) => {
    const answer = await run(client.withAuth("category.Create", {}, { name: STR_NEW_CATEGORY_NAME, parent_id: parent?.id ?? null }));
    if (!answer.ok) {
      logInfo("err!");
      return;
    }
    const added = createCategory(answer.value.id, STR_NEW_CATEGORY_NAME, [], true);
    (parent === null ? categories : parent.children).update((siblings) => [...siblings, added]);
  });
}

function updateCategory({ loader }: CategoriesState, category: Category, request: UpdateCategoryRequest): void {
  loader.load(async (run, client) => {
    const answer = await run(client.withAuth("category.Update", { category_id: category.id }, request));
    if (!answer.ok) logInfo("err!");
  });
}

export function moveCategory(row: CategoryRowState, direction: "up" | "down"): void {
  row.closeMenu();
  const siblings = siblingsOf(row);
  const list = siblings.get();
  const from = list.findIndex(({ id }) => id === row.category.id);
  unwrapJi(from === -1 ? null : from);
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= list.length) return;
  siblings.update((before) => {
    const after = [...before];
    after.splice(to, 0, ...after.splice(from, 1));
    return after;
  });
  updateCategory(row.state, row.category, { name: null, index: to });
}

export function deleteCategory(row: CategoryRowState): void {
  row.state.loader.load(async (run, client) => {
    const { id } = row.category;
    const answer = await run(client.withAuth("category.Delete", { category_id: id }));
    if (answer.ok) siblingsOf(row).update((siblings) => siblings.filter((each) => each.id !== id));
    else logInfo("err!");
  });
}

/** Legacy behavior: also sent for an unchanged name and for an empty one (categories/actions.rs:198-209, PB-Q-admin-media-35). */
export function renameCategory(state: CategoriesState, category: Category, name: string): void {
  category.name.set(name);
  updateCategory(state, category, { name, index: null });
}
