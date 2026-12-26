// The categories of an asset, its "Keywords" on the publish page too: the field that searches and chooses them, and a pill for each.
// Consumer: common-fields.tsx. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Category, CategoryId } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { CategoriesInput } from "../../../ui/categories-input/categories-input";
import { flattenCategories } from "../../../ui/categories-input/options";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { PillClose } from "../../../ui/pill-close/pill-close";
import { PillCloseDelete } from "../../../ui/pill-close-delete/pill-close-delete";
import styles from "./category-select.module.css";

const STR_KEYWORDS = "Keywords";
const STR_PLACEHOLDER = "Search to add one or more";
/** A category that the server no longer has. */
const STR_UNKNOWN = "-";

export interface CategorySelectProps {
  /** The tree; empty until it is loaded. */
  available: readonly Category[];
  selected: Mutable<Set<CategoryId>>;
}

export function CategorySelect(props: CategorySelectProps): JSX.Element {
  const toggle = (id: CategoryId): void => {
    const next = new Set(props.selected.get());
    if (!next.delete(id)) next.add(id);
    props.selected.set(next);
  };
  return (
    <Show when={props.available.length > 0 && props.available} keyed>
      {(available) => {
        const names = new Map(flattenCategories(available).map(({ id, name }) => [id, name]));
        return (
          <div class={styles["categories"]}>
            <InputWrapper label={STR_KEYWORDS}>
              <CategoriesInput value="" placeholder={STR_PLACEHOLDER} categories={available} selected={props.selected.signal()} onToggle={toggle} />
            </InputWrapper>
            <div class={styles["pills"]}>
              <For each={[...props.selected.signal()]}>
                {(id) => <PillClose label={names.get(id) ?? STR_UNKNOWN} delete={<PillCloseDelete host={{ "data-slot": "delete", ref: onCapture("click", () => toggle(id)) }} />} />}
              </For>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
