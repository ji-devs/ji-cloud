// One category to tick, with those below it (render_select of admin/src/images/meta/sections/categories/dom.rs).
// Consumers: categories.tsx and itself.
//
// A category that has others below it has no tick to set, only one to take away when the image is in it.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { ButtonExpand } from "../../../../../../ui/button-expand/button-expand";
import { DropdownTree } from "../../../../../../ui/dropdown-tree/dropdown-tree";
import { InputCheckbox } from "../../../../../../ui/input-checkbox/input-checkbox";
import { toggleListed } from "../../actions";
import type { EditableImage, MetaState } from "../../state";
import { isAllExpanded, setExpanded, type TreeCategory } from "../tree-category";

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
  const isIn = (): boolean => image.categories.signal().has(category.id);
  return (
    <DropdownTree
      expanded={category.expanded.signal()}
      onToggle={({ value }) => category.expanded.setNeq(value)}
      hasChildren={hasChildren}
      isChild={isChild}
      content={
        <>
          <Show when={!hasChildren || isIn()} fallback={<div data-slot="content">{category.name}</div>}>
            <InputCheckbox
              label={category.name}
              checked={isIn()}
              onToggle={({ value }) => toggleListed(meta, image.categories, category.id, value, (categories) => ({ categories }))}
              host={{ "data-slot": "content" }}
            />
          </Show>
          <Show when={hasChildren && isChild !== true}>
            <ButtonExpand expanded={isAllExpanded(category)} onToggle={({ value }) => setExpanded(category, value)} host={{ "data-slot": "content" }} />
          </Show>
        </>
      }
    >
      <div data-slot="children">
        <For each={category.children}>{(child) => <CategorySelect meta={meta} image={image} category={child} isChild />}</For>
      </div>
    </DropdownTree>
  );
}
