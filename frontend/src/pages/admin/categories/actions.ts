// The requests of the categories page. Consumers: categories.tsx, category-row.tsx. Cases: categories.test.tsx.
import { unwrapJi } from "../../../lib/crash";
import type { Mutable } from "../../../lib/mutable";
import { error, toastOnErr } from "../../../ui/toasts/toasts";
import { createCategory, fromDb, type CategoriesState, type Category, type CategoryRowState } from "./state";

const STR_NEW_CATEGORY_NAME = "New Category";
const STR_NEEDS_NAME = "A category needs a name.";

export function toggleExpandAll(category: Category, isExpanded: boolean): void {
  category.expanded.set(isExpanded);
  for (const child of category.children.get()) toggleExpandAll(child, isExpanded);
}

export function loadCategories({ loader, categories, isFailed }: CategoriesState): void {
  loader.load(async (run, client) => {
    const answer = await run(client.withAuth("category.Get", {}, { ids: "", scope: "Descendants" }));
    isFailed.setNeq(!answer.ok);
    if (answer.ok) categories.set(answer.value.categories.map(fromDb));
  });
}

/** The list the category is in, itself included. */
const siblingsOf = ({ parent, state }: CategoryRowState): Mutable<readonly Category[]> => (parent === null ? state.categories : parent.children);

export function addCategory({ tasks, categories }: CategoriesState, parent: Category | null): void {
  tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("category.Create", {}, { name: STR_NEW_CATEGORY_NAME, parent_id: parent?.id ?? null }));
    if (!answer.ok) return;
    parent?.expanded.set(true);
    const added = createCategory(answer.value.id, STR_NEW_CATEGORY_NAME, [], true);
    (parent === null ? categories : parent.children).update((siblings) => [...siblings, added]);
  });
}

/** Puts the category at this place of its list; returns where it was. */
function place(siblings: Mutable<readonly Category[]>, category: Category, to: number): number {
  const from = siblings.get().indexOf(category);
  unwrapJi(from === -1 ? null : from);
  siblings.update((before) => {
    const after = [...before];
    after.splice(to, 0, ...after.splice(from, 1));
    return after;
  });
  return from;
}

/** The row moves at once, and back when the server refuses it. */
export function moveCategory(row: CategoryRowState, direction: "up" | "down"): void {
  row.closeMenu();
  const { category, state } = row;
  const siblings = siblingsOf(row);
  const to = siblings.get().indexOf(category) + (direction === "up" ? -1 : 1);
  if (to < 0 || to >= siblings.get().length) return;
  const from = place(siblings, category, to);
  state.tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("category.Update", { category_id: category.id }, { name: null, index: to }));
    if (!answer.ok) place(siblings, category, from);
  });
}

export function deleteCategory(row: CategoryRowState): void {
  row.state.tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("category.Delete", { category_id: row.category.id }));
    if (answer.ok) siblingsOf(row).update((siblings) => siblings.filter((each) => each !== row.category));
  });
}

/** The new name shows at once, and the old one again when the server refuses it. */
export function renameCategory({ tasks }: CategoriesState, category: Category, text: string): void {
  const before = category.name.get();
  const name = text.trim();
  if (name === "") error(STR_NEEDS_NAME);
  if (name === "" || name === before) return;
  category.name.set(name);
  tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("category.Update", { category_id: category.id }, { name, index: null }));
    if (!answer.ok) category.name.set(before);
  });
}
