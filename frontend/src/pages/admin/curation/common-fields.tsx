// The fields that a JIG, a playlist and a resource have alike: the author, the language, the ages, the affiliations, the categories
// and, at the end, the description and the keywords
// (frontend/apps/crates/entry/admin/src/jig_curation/details/dom/{mod,language,age,affiliation}.rs).
// Consumers: the JIG, playlist and resource details. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { EditableAsset, EditableCourse } from "../../../lib/editable-asset";
import { JIG_LANGUAGES } from "../../../lib/languages";
import type { Mutable } from "../../../lib/mutable";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { InputWrapper } from "../../../ui/input-wrapper/input-wrapper";
import { CategorySelect } from "./category-select";
import { MetadataSelect } from "./metadata-select";
import { SignatureCheckbox } from "./signature-checkbox";
import type { CurationState } from "./state";
import { TextField } from "./text-field";

const STR_AUTHOR = "Author name";
const STR_REQUIRES_SIGNATURE = "Requires signature";
const STR_LANGUAGE_LABEL = "Language of instructions";
const STR_LANGUAGE_PLACEHOLDER = "Select language";
const STR_AGE_LABEL = "Age";
const STR_AFFILIATION_LABEL = "Affiliation";
const STR_KEYWORDS = "Additional keywords";

type AssetWithDetails = Exclude<EditableAsset, EditableCourse>;

export interface CommonFieldsProps<A extends AssetWithDetails, O extends string> {
  state: CurationState<A, O>;
  asset: A;
  nameLabel: string;
  descriptionLabel: string;
  /** None for a resource. Read once. */
  requiresSignature?: Mutable<boolean> | undefined;
}

export function CommonFields<A extends AssetWithDetails, O extends string>(props: CommonFieldsProps<A, O>): JSX.Element {
  const language = (): string => JIG_LANGUAGES.find(({ code }) => code === props.asset.language.signal())?.displayName ?? "";
  return (
    <>
      <TextField label={props.nameLabel} value={props.asset.displayName} />
      <InputWrapper label={STR_AUTHOR}>
        <input readonly value={props.asset.authorName ?? ""} />
      </InputWrapper>
      <Show when={props.requiresSignature} keyed>
        {(requiresSignature) => (
          <InputWrapper label={STR_REQUIRES_SIGNATURE}>
            <SignatureCheckbox value={requiresSignature} onToggle={(isRequired) => requiresSignature.set(isRequired)} />
          </InputWrapper>
        )}
      </Show>
      <InputSelect label={STR_LANGUAGE_LABEL} placeholder={STR_LANGUAGE_PLACEHOLDER} value={language()}>
        <For each={JIG_LANGUAGES}>
          {({ code, displayName }) => (
            <InputSelectOption
              selected={props.asset.language.signal() === code}
              onSelected={({ selected }) => {
                if (selected) props.asset.language.set(code);
              }}
            >
              {displayName}
            </InputSelectOption>
          )}
        </For>
      </InputSelect>
      <MetadataSelect label={STR_AGE_LABEL} available={props.state.ages.signal()} selected={props.asset.ageRanges} />
      <MetadataSelect label={STR_AFFILIATION_LABEL} available={props.state.affiliations.signal()} selected={props.asset.affiliations} />
      <CategorySelect available={props.state.categories.signal()} selected={props.asset.categories} />
      <TextField label={props.descriptionLabel} value={props.asset.description} multiline />
      <TextField label={STR_KEYWORDS} value={props.asset.otherKeywords} multiline />
    </>
  );
}
