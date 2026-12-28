// The age groups, subjects and affiliations a user can choose, from the metadata.
import type { MetadataResponse } from "../../../contract/index";
import type { ActivePopup } from "./state";

export interface MetadataOption {
  readonly id: string;
  readonly name: string;
}

const listOf = (metadata: MetadataResponse, kind: ActivePopup): readonly { readonly id: string; readonly display_name: string }[] => {
  switch (kind) {
    case "affiliations":
      return metadata.affiliations;
    case "subjects":
      return metadata.subjects;
    case "ageRanges":
      return metadata.age_ranges;
  }
};

export function optionsOf(metadata: MetadataResponse | null, kind: ActivePopup): readonly MetadataOption[] {
  return metadata === null ? [] : listOf(metadata, kind).map(({ id, display_name: name }) => ({ id, name }));
}
