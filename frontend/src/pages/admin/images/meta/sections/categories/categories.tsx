// The second section: the category tree to tick, and those that are ticked (admin/src/images/meta/sections/categories/dom.rs,
// elements/src/entry/admin/images/meta/sections/categories.ts). Consumer: meta.tsx. Cases: ../../meta.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { ButtonExpand } from "../../../../../../ui/button-expand/button-expand";
import { CardBlue } from "../../../../../../ui/card-blue/card-blue";
import { hostAttrs } from "../../../../../../ui/host";
import type { EditableImage, MetaState } from "../../state";
import { CategoryReport } from "../category-report";
import { isAllExpanded, setExpanded, type TreeCategory } from "../tree-category";
import styles from "./categories.module.css";
import { CategorySelect } from "./category-select";

const STR_CATEGORIES_SELECT = "Categories";
const STR_CATEGORIES_REPORT = "Categories summary";

export interface ImageMetaSectionCategoriesProps {
  meta: MetaState;
  image: EditableImage;
  categories: readonly TreeCategory[];
}

export function ImageMetaSectionCategories(props: ImageMetaSectionCategoriesProps): JSX.Element {
  const root = hostAttrs("ImageMetaSectionCategories", styles["host"], () => undefined);
  return (
    <span {...root}>
      <div class={styles["categorySelect"]}>
        <div class={styles["headerLine"]}>
          <header role="banner" class={styles["header"]}>{STR_CATEGORIES_SELECT}</header>
          <ButtonExpand expanded={props.categories.every(isAllExpanded)} onToggle={({ value }) => { for (const category of props.categories) setExpanded(category, value); }} host={{ "data-slot": "expand" }} />
        </div>
        <div data-slot="category-select">
          <For each={props.categories}>{(category) => <CategorySelect meta={props.meta} image={props.image} category={category} />}</For>
        </div>
      </div>
      <div>
        <header role="banner" class={styles["header"]}>{STR_CATEGORIES_REPORT}</header>
        <CardBlue>
          <div data-slot="category-report">
            <For each={props.categories}>{(category) => <CategoryReport selected={props.image.categories} category={category} />}</For>
          </div>
        </CardBlue>
      </div>
    </span>
  );
}
