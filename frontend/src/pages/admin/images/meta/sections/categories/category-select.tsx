// One category to tick, with those below it (render_select of admin/src/images/meta/sections/categories/dom.rs).
// Consumers: categories.tsx and itself.
//
// Legacy behavior: a category that has others below it has no tick, also when the image is in it
// (categories/dom.rs:69-84, PB-Q-admin-media-18).
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { ButtonExpand } from "../../../../../../ui/button-expand/button-expand";
import { DropdownTree } from "../../../../../../ui/dropdown-tree/dropdown-tree";
import { InputCheckbox } from "../../../../../../ui/input-checkbox/input-checkbox";
import { save } from "../../actions";
import { toggleIn, type EditableImage, type MetaState } from "../../state";
import { setExpanded, type TreeCategory } from "../tree-category";

export interface CategorySelectProps {
  /** All read once. */
  meta: MetaState;
  image: EditableImage;
  category: TreeCategory;
  isChild?: boolean | undefined;
}

export function CategorySelect(props: CategorySelectProps): JSX.Element {
  const { meta, image, category, isChild } = props;
  const hasChildren = category.children.length > 0;
  return (
    <DropdownTree
      expanded={category.expanded.signal()}
      hasChildren={hasChildren}
      isChild={isChild}
      content={
        <Show
          when={hasChildren}
          fallback={
            <InputCheckbox
              label={category.name}
              checked={image.categories.signal().has(category.id)}
              onToggle={({ value }) => save(meta, { categories: toggleIn(image.categories, category.id, value) })}
              host={{ "data-slot": "content" }}
            />
          }
        >
          <div data-slot="content">{category.name}</div>
          <Show when={isChild !== true}>
            <ButtonExpand expanded={false} onToggle={({ value }) => setExpanded(category, value)} host={{ "data-slot": "content" }} />
          </Show>
        </Show>
      }
    >
      <div data-slot="children">
        <For each={category.children}>{(child) => <CategorySelect meta={meta} image={image} category={child} isChild />}</For>
      </div>
    </DropdownTree>
  );
}
