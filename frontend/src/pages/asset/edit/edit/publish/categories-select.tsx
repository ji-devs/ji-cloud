// The keywords (categories) of the asset: the field that chooses them, and a pill for each
// (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/{categories_select,category_pills}.rs).
// Consumer: pre-publish.tsx. Cases: publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { CategoryId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { onCapture } from "../../../../../lib/listen";
import { emitted, routedEffect, routedMemo } from "../../../../../lib/routed";
import { CategoriesInput } from "../../../../../ui/categories-input/categories-input";
import { InputWrapper } from "../../../../../ui/input-wrapper/input-wrapper";
import { PillClose } from "../../../../../ui/pill-close/pill-close";
import { PillCloseDelete } from "../../../../../ui/pill-close-delete/pill-close-delete";
import { saveDraft } from "./actions";
import type { PublishForm } from "./state";
import { toggled } from "./toggled";

const STR_CATEGORIES_LABEL = "Keywords";
const STR_CATEGORIES_PLACEHOLDER = "Select one or more";

interface CategoriesProps {
  /** Read once. */
  readonly form: PublishForm;
}

/** "Parent/Child +2". A category that does not exist (any more) crashes the page. */
function summary({ categoryLabels }: PublishForm, selected: ReadonlySet<CategoryId>): string {
  const [first] = selected;
  if (first === undefined) return "";
  const label = unwrapJi(categoryLabels.get(first));
  return selected.size === 1 ? label : `${label} +${selected.size - 1}`;
}

export function CategoriesSelect(props: CategoriesProps): JSX.Element {
  const { form } = props;
  const { categories } = form.asset;
  // Every value saves the draft, also the one the form starts with (PB-Q-asset-edit-02).
  routedEffect(
    () => categories.signal(),
    () => saveDraft(form),
  );
  const value = routedMemo(() => summary(form, categories.signal()));
  return (
    <InputWrapper label={STR_CATEGORIES_LABEL} host={{ "data-slot": "catagories-select" }}>
      <CategoriesInput
        value={emitted(value)}
        placeholder={STR_CATEGORIES_PLACEHOLDER}
        categories={form.categories}
        selected={categories.signal()}
        onToggle={(id) => { categories.update((selected) => toggled(selected, id)); }}
        testId="publish.categories"
      />
    </InputWrapper>
  );
}

export function CategoryPills(props: CategoriesProps): JSX.Element {
  const { form } = props;
  return (
    <div data-slot="category-labels">
      <For each={[...form.asset.categories.signal()]}>{(id) => <CategoryPill form={form} id={id} />}</For>
    </div>
  );
}

function CategoryPill(props: CategoriesProps & { readonly id: CategoryId }): JSX.Element {
  const { form, id } = props;
  const label = routedMemo(() => unwrapJi(form.categoryLabels.get(id)));
  const remove = (): void => {
    form.asset.categories.update((selected) => new Set([...selected].filter((item) => item !== id)));
    saveDraft(form);
  };
  return (
    <PillClose
      label={emitted(label)}
      delete={<PillCloseDelete host={{ "data-slot": "delete", ref: onCapture("click", remove) }} />}
    />
  );
}
