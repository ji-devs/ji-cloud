// The categories page: the tree, "Add Category", and the question before a delete (admin/src/categories/dom.rs).
// Consumer: pages/admin/router. Cases: categories.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { ButtonExpand } from "../../../ui/button-expand/button-expand";
import { ModalConfirm } from "../../../ui/modal-confirm/modal-confirm";
import { PageFailed } from "../../../ui/page-message/page-message";
import { WindowLoaderBlock } from "../../../ui/window-loader-block/window-loader-block";
import { addCategory, deleteCategory, loadCategories, toggleExpandAll } from "./actions";
import { CategoryPage } from "./category-page";
import { CategoryRow } from "./category-row";
import { createCategoriesState, isAllExpanded } from "./state";

const STR_DELETE_TITLE = "Warning";
const strDeleteContent = (name: string): string =>
  `Deleting the category "${name}" will also remove it from any images or JIGs associated with it. Are you sure you want to delete this category?`;
const STR_DELETE_CONFIRM = "Yes, delete";
const STR_DELETE_CANCEL = "Don't delete";

export function CategoriesPage(): JSX.Element {
  const state = createCategoriesState();
  loadCategories(state);
  return (
    <span>
      <Show when={state.deleting.signal()} keyed>
        {(row) => (
          <ModalConfirm
            dangerous
            title={STR_DELETE_TITLE}
            content={strDeleteContent(row.category.name.get())}
            cancelText={STR_DELETE_CANCEL}
            confirmText={STR_DELETE_CONFIRM}
            confirmIcon="core/menus/delete-white.svg"
            onCancel={() => state.deleting.set(null)}
            onConfirm={() => {
              state.deleting.set(null);
              deleteCategory(row);
            }}
          />
        )}
      </Show>
      <CategoryPage
        onAdd={() => addCategory(state, null)}
        expand={
          <ButtonExpand
            expanded={state.categories.signal().every(isAllExpanded)}
            onToggle={({ value }) => { for (const category of state.categories.get()) toggleExpandAll(category, value); }}
            host={{ "data-slot": "expand" }}
          />
        }
      >
        <div data-slot="middle">
          <Show when={!state.isFailed.signal()} fallback={<PageFailed onRetry={() => loadCategories(state)} />}>
            <For each={state.categories.signal()}>{(category) => <CategoryRow parent={null} category={category} state={state} />}</For>
          </Show>
        </div>
      </CategoryPage>
      <WindowLoaderBlock visible={state.loader.isLoading() || state.tasks.isRunning()} />
    </span>
  );
}
