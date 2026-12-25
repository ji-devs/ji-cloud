// The "Sort by" select of a curation table (frontend/apps/crates/entry/admin/src/jig_curation/table/dom.rs:35-55).
// Consumers: the JIG, resource and course tables. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { EditableAsset } from "../../../lib/editable-asset";
import { InputSelect } from "../../../ui/input-select/input-select";
import { InputSelectOption } from "../../../ui/input-select-option/input-select-option";
import { TableOrderBy } from "../tables/order-by";
import { setOrderBy } from "./actions";
import type { CurationState } from "./state";

export interface OrderBySelectProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  /** The orders with their names. */
  options: readonly (readonly [O, string])[];
}

export function OrderBySelect<A extends EditableAsset, O extends string>(props: OrderBySelectProps<A, O>): JSX.Element {
  // The results of a search have the order of the search
  const label = (): string | undefined => props.options.find(([option]) => option === props.state.orderBy.signal())?.[1];
  return (
    <Show when={props.state.query.signal() === null}>
      <TableOrderBy>
        <InputSelect value={label()}>
          <For each={props.options}>
            {([option, name]) => (
              <InputSelectOption
                selected={props.state.orderBy.signal() === option}
                onSelected={({ selected }) => {
                  if (selected) setOrderBy(props.state, option);
                }}
              >
                {name}
              </InputSelectOption>
            )}
          </For>
        </InputSelect>
      </TableOrderBy>
    </Show>
  );
}
