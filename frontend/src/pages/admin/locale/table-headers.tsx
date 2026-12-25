// The head of the localization table: the name of each visible column, its filter and its "Sort"
// (admin/src/locale/components/table_headers.rs, elements/src/entry/admin/locale/{locale-cell-header,locale-sort-button}.ts).
// Consumer: locale-outer.tsx. Cases: locale.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { onCapture } from "../../../lib/listen";
import type { Mutable } from "../../../lib/mutable";
import { ButtonRect } from "../../../ui/button-rect/button-rect";
import { changeFilter, sortBy, statusOf } from "./actions";
import { Choice } from "./choice";
import { LocaleRow } from "./locale-row";
import { STR_STATUSES, type Column, type LocaleState, type SortKind } from "./state";
import styles from "./table-headers.module.css";

const STR_SORT = "Sort";

interface FilterProps<K> {
  /** All read once. */
  filter: Mutable<ReadonlyMap<K, boolean>>;
  keyOf: (value: string) => K;
  /** The options now; a tracked read makes them again on each change. */
  options: () => readonly { readonly value: string; readonly text: string; readonly selected: boolean }[];
}

function Filter<K>(props: FilterProps<K>): JSX.Element {
  const { filter, keyOf, options } = props;
  return (
    <select multiple style={{ width: "100px" }} ref={(element) => { onCapture("change", () => changeFilter(filter, element, keyOf))(element); }}>
      <For each={options()}>{({ value, text, selected }) => <Choice value={value} selected={selected} text={text} />}</For>
    </select>
  );
}

function SortButton(props: { state: LocaleState; column: SortKind }): JSX.Element {
  const { state, column } = props;
  const isSorted = (): boolean => state.sort.signal().column === column;
  return (
    <ButtonRect kind="text" color="blue" host={{ class: [styles["sort"], isSorted() && styles["sorted"]], ref: onCapture("click", () => sortBy(state, column)) }}>
      {STR_SORT}
    </ButtonRect>
  );
}

function Header(props: { state: LocaleState; column: Column }): JSX.Element {
  const { state, column } = props;
  const actions = (): JSX.Element => {
    switch (column) {
      case "Section":
        return (
          <>
            <Filter filter={state.sectionFilter} keyOf={(value) => value} options={() => [...state.sectionFilter.signal()].map(([value, selected]) => ({ value, text: value, selected }))} />
            <SortButton state={state} column={column} />
          </>
        );
      case "Item Kind": {
        const filter = state.itemKindFilter.get();
        const kinds = [{ id: null, name: "" }, ...state.itemKinds].map(({ id, name }) => ({ value: id ?? "", text: name, selected: filter.get(id) === true }));
        return (
          <>
            <Filter filter={state.itemKindFilter} keyOf={(value) => (value === "" ? null : value)} options={() => kinds} />
            <SortButton state={state} column={column} />
          </>
        );
      }
      case "Status": {
        const statuses = [...state.statusFilter.get()].map(([status, selected]) => ({ value: STR_STATUSES[status], text: STR_STATUSES[status], selected }));
        return (
          <>
            <Filter filter={state.statusFilter} keyOf={statusOf} options={() => statuses} />
            <SortButton state={state} column={column} />
          </>
        );
      }
      case "English":
      case "Hebrew":
      case "Comments":
        return <SortButton state={state} column={column} />;
      default:
        return null;
    }
  };
  const isAdminOnly = column === "App" || column === "Element" || column === "Mock";
  return (
    <span class={styles["header"]} data-header={column}>
      {actions()}
      <span class={[styles["label"], isAdminOnly && styles["adminOnly"]]}>
        <Show when={column !== "Actions"}>{column}</Show>
      </span>
    </span>
  );
}

export function TableHeaders(props: { state: LocaleState }): JSX.Element {
  const { state } = props;
  return (
    <LocaleRow even>
      <For each={state.visibleColumns.signal()}>{(column) => <Header state={state} column={column} />}</For>
    </LocaleRow>
  );
}
