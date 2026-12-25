// The multiple select of an asset's age ranges or affiliations
// (frontend/apps/crates/entry/admin/src/jig_curation/details/dom/{age,affiliation}.rs).
// Consumers: common-fields.tsx. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { Mutable } from "../../../lib/mutable";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";

const STR_PLACEHOLDER = "Select one or more";

export interface MetadataSelectProps {
  label: string;
  /** The metadata; empty until it is loaded. */
  available: readonly { readonly id: string; readonly display_name: string }[];
  selected: Mutable<Set<string>>;
}

export function MetadataSelect(props: MetadataSelectProps): JSX.Element {
  // An id that is not in the metadata is left out, unlike in the table (age.rs:66-76, PB-Q-admin-curation-32).
  const value = (): string => [...props.selected.signal()].flatMap((id) => props.available.find((entry) => entry.id === id)?.display_name ?? []).join(", ");
  // Legacy behavior: a choice turns the stored membership around, whatever the option says
  // (jig_curation/details/dom/age.rs:50-57, PB-Q-admin-curation-30).
  const toggle = (id: string): void => {
    const next = new Set(props.selected.get());
    if (!next.delete(id)) next.add(id);
    props.selected.set(next);
  };
  return (
    <InputSelect label={props.label} placeholder={STR_PLACEHOLDER} multiple value={value()}>
      <For each={props.available}>
        {({ id, display_name }) => (
          <InputSelectOption selected={props.selected.signal().has(id)} onSelected={() => toggle(id)}>
            {display_name}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}
