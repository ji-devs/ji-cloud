// A curation table: the search, its controls, the header and the lines
// (elements/src/entry/admin/{jig,playlist,resource,course}-curation/*-table.ts, which differ in their headers).
//
// Consumers: pages/admin/*-curation. Cases: curation.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { EditableAsset } from "../../../lib/editable-asset";
import { InputSearch } from "../../../ui/input-search/input-search";
import { TableLine } from "../tables/table-line";
import { searchAssets } from "./actions";
import styles from "./curation-table.module.css";
import type { CurationState } from "./state";

const STR_SEARCH = "Search...";

export interface CurationTableProps<A extends EditableAsset, O extends string> {
  state: CurationState<A, O>;
  headers: readonly string[];
  controls: JSX.Element;
  /** The number of elements in front of the first line in the old table element: the search and the controls. */
  elementsBefore: number;
  /** The cells of one line. */
  children: (asset: A) => JSX.Element;
}

export function CurationTable<A extends EditableAsset, O extends string>(props: CurationTableProps<A, O>): JSX.Element {
  return (
    <span data-component="CurationTable">
      <div class={styles["controls"]}>
        <InputSearch placeholder={STR_SEARCH} value={props.state.query.get() ?? ""} onSearch={({ query }) => searchAssets(props.state, query)} />
        <div class={styles["filterControls"]}>{props.controls}</div>
      </div>
      <div class={styles["table"]} style={{ "grid-template-columns": `repeat(${props.headers.length}, 1fr)` }}>
        <TableLine>
          <For each={props.headers}>{(header) => <div class={styles["headerCell"]}>{header}</div>}</For>
        </TableLine>
        <For each={props.state.assets.signal()}>
          {(asset, at) => <TableLine even={(props.elementsBefore + at() + 1) % 2 === 0}>{props.children(asset)}</TableLine>}
        </For>
      </div>
    </span>
  );
}
