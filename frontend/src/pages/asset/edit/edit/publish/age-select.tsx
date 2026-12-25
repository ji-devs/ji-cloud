// The age ranges of the asset (frontend/apps/crates/entry/asset/edit/src/edit/publish/pre_publish/dom/age.rs).
// Consumer: pre-publish.tsx. Cases: publish.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { AgeRangeId } from "../../../../../contract/index";
import { unwrapJi } from "../../../../../lib/crash";
import { editableAssetAgeRanges } from "../../../../../lib/editable-asset/index";
import { emitted, routedMemo } from "../../../../../lib/routed";
import { InputSelect } from "../../../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../../../ui/input-select-option/input-select-option";
import { saveDraft } from "./actions";
import { prefilledTag, STR_TAG_FROM_BRIEF, type PublishForm } from "./state";
import { toggled } from "./toggled";

const STR_AGE_LABEL = "Age range";
const STR_AGE_PLACEHOLDER = "Select one or more";

export function AgeSelect(props: { /** Read once. */ readonly form: PublishForm }): JSX.Element {
  const { form } = props;
  const ageRanges = editableAssetAgeRanges(form.asset);
  // A range that the metadata does not have crashes the page.
  const value = routedMemo(() =>
    [...ageRanges.signal()].map((id) => unwrapJi(form.ages.find((age) => age.id === id)).display_name).join(", "),
  );
  const toggle = (id: AgeRangeId): void => {
    ageRanges.update((ages) => toggled(ages, id));
    saveDraft(form);
  };
  return (
    <InputSelect
      label={STR_AGE_LABEL}
      placeholder={STR_AGE_PLACEHOLDER}
      tag={prefilledTag(form, STR_TAG_FROM_BRIEF)}
      multiple
      value={emitted(value)}
      error={form.submissionTried.signal() && ageRanges.signal().size === 0}
      host={{ "data-slot": "age", "data-testid": "publish.age" }}
    >
      <For each={form.ages}>
        {(age) => (
          <InputSelectOption selected={ageRanges.signal().has(age.id)} onSelected={() => toggle(age.id)}>
            {age.display_name}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}
