// One category of the tree with its name field, its menu, and the rows below it (CategoryDom, ContentDom, ContentLineDom
// and MenuDom of admin/src/categories/dom.rs). Consumers: categories.tsx and itself. Cases: categories.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import { ButtonExpand } from "../../../ui/button-expand/button-expand";
import { ButtonRect, type ButtonRectColor } from "../../../ui/button-rect/button-rect";
import { DropdownTree } from "../../../ui/dropdown-tree/dropdown-tree";
import { InputTextContent } from "../../../ui/input-text-content/input-text-content";
import { MenuEllipses, type MenuEllipsesHandle } from "../../../ui/menu-ellipses/menu-ellipses";
import { addCategory, moveCategory, renameCategory, toggleExpandAll } from "./actions";
import type { CategoriesState, Category, CategoryRowState } from "./state";

const STR_ADD = "Add";
const STR_MOVE_UP = "Move up";
const STR_MOVE_DOWN = "Move down";
const STR_RENAME = "Rename";
const STR_DELETE = "Delete";

export interface CategoryRowProps {
  /** All read once: a row belongs to one category for its lifetime. */
  parent: Category | null;
  category: Category;
  state: CategoriesState;
}

export function CategoryRow(props: CategoryRowProps): JSX.Element {
  const { parent, category, state } = props;
  let menu: MenuEllipsesHandle | undefined;
  const row: CategoryRowState = { parent, category, state, closeMenu: () => menu?.setVisible(false) };
  // The old color "darkGray" had no rule either, so the text takes the inherited color (rectangle.ts:44-95).
  const line = (text: string, onClick: () => void, color: ButtonRectColor = "black"): JSX.Element => (
    <ButtonRect kind="text" color={color} host={{ ref: onCapture("click", onClick) }}>{text}</ButtonRect>
  );
  return (
    <DropdownTree
      expanded={category.expanded.signal()}
      hasChildren={category.children.signal().length > 0}
      isChild={parent !== null}
      content={
        <MenuEllipses
          handle={(api) => { menu = api; }}
          host={{ "data-slot": "content" }}
          content={
            <>
              <InputTextContent
                editing={category.editing.signal()}
                value={category.name.signal()}
                onChange={({ value }) => renameCategory(state, category, value)}
                host={{ "data-slot": "content" }}
              />
              <Show when={parent === null}>
                <ButtonExpand expanded={false} onToggle={({ value }) => toggleExpandAll(category, value)} host={{ "data-slot": "content" }} />
              </Show>
            </>
          }
          menuContent={
            <div data-slot="menu-content">
              {line(STR_ADD, () => {
                row.closeMenu();
                addCategory(state, category);
              })}
              {line(STR_MOVE_UP, () => moveCategory(row, "up"))}
              {line(STR_MOVE_DOWN, () => moveCategory(row, "down"))}
              {line(STR_RENAME, () => {
                category.editing.set(true);
                row.closeMenu();
              })}
              {line(STR_DELETE, () => {
                row.closeMenu();
                state.deleting.set(row);
              }, "red")}
            </div>
          }
        />
      }
    >
      <div data-slot="children">
        <For each={category.children.signal()}>{(child) => <CategoryRow parent={category} category={child} state={state} />}</For>
      </div>
    </DropdownTree>
  );
}
