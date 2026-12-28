// The layout of the categories page (elements/src/entry/admin/category/pages/landing.ts and its "Add Category" button,
// category/buttons/add.ts). Consumer: categories.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../lib/listen";
import { ButtonRectIcon } from "../../../ui/button-rect-icon/button-rect-icon";
import { hostAttrs } from "../../../ui/host";
import { TitleJi } from "../../../ui/title-ji/title-ji";
import { UnderlinedTitle } from "../../../ui/underlined-title/underlined-title";
import styles from "./category-page.module.css";

const STR_LABEL = "Edit Categories";
const STR_CATEGORIES = "Categories";
const STR_ADD = "Add Category";

export interface CategoryPageProps {
  onAdd: () => void;
  expand: JSX.Element;
  /** The tree, one element with data-slot="middle". */
  children?: JSX.Element;
}

export function CategoryPage(props: CategoryPageProps): JSX.Element {
  const root = hostAttrs("CategoryPage", undefined, () => undefined);
  return (
    <span {...root}>
      <div class={styles["mainWrapper"]}>
        <UnderlinedTitle title={STR_LABEL} />
        <div class={styles["wrapper"]}>
          <div class={styles["middle"]}>
            <div class={styles["subWrapper"]}>
              <div class={styles["titleWrapper"]}>
                <TitleJi color="blue" host={{ class: styles["title"] }}>{STR_CATEGORIES}</TitleJi>
                {props.expand}
              </div>
              <span data-component="CategoryButtonAdd" data-slot="add" ref={onCapture("click", () => props.onAdd())}>
                <ButtonRectIcon color="blue" iconBefore="plus">{STR_ADD}</ButtonRectIcon>
              </span>
            </div>
            {props.children}
          </div>
        </div>
      </div>
    </span>
  );
}
