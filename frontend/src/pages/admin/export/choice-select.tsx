// A select of the export page (frontend/apps/crates/entry/admin/src/export/dom.rs).
// Consumers: export.tsx, users-export.tsx. Cases: export.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { Mutable } from "../../../lib/mutable";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";

export interface ChoiceSelectProps<T> {
  label: string;
  /** The choices with their names. */
  options: readonly (readonly [T, string])[];
  value: Mutable<T | null> | Mutable<T>;
  /** Shown while nothing is chosen. */
  placeholder?: string | undefined;
}

export function ChoiceSelect<T>(props: ChoiceSelectProps<T>): JSX.Element {
  const isChosen = (option: T): boolean => props.value.signal() === option;
  const text = (): string | undefined => props.options.find(([option]) => isChosen(option))?.[1];
  return (
    <InputSelect label={props.label} placeholder={props.placeholder} multiple={false} value={text()}>
      <For each={props.options}>
        {([option, name]) => (
          // Whatever the option says: an event is a choice.
          <InputSelectOption selected={isChosen(option)} onSelected={() => props.value.set(option)}>
            {name}
          </InputSelectOption>
        )}
      </For>
    </InputSelect>
  );
}
