// The grid of the users, schools and members tables: a header line, then the rows. The controls stand above the first two
// (elements/src/entry/admin/users/table.ts, schools/school-table.ts, schools/school-user-table.ts).
//
// Consumers: users-table, school-table, school-details. A row is a TableLine.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import { hostAttrs, type HostProps } from "../../../ui/host";
import { TableLine } from "./table-line";
import styles from "./people-table.module.css";

export interface PeopleTableProps {
  headers: readonly string[];
  /** The left part of the bar above the table. */
  search?: JSX.Element;
  /** The right part of the bar. */
  controls?: JSX.Element;
  /** Read once: whether there is a bar. */
  hasBar?: boolean | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function PeopleTable(props: PeopleTableProps): JSX.Element {
  const root = hostAttrs("PeopleTable", undefined, () => props.host);
  return (
    <span {...root}>
      <Show when={props.hasBar}>
        <div class={styles["controls"]}>
          {props.search}
          <div class={styles["filterControls"]}>{props.controls}</div>
        </div>
      </Show>
      <div class={styles["table"]} style={{ "grid-template-columns": `repeat(${props.headers.length}, 1fr)` }}>
        <TableLine>
          <For each={props.headers}>{(header) => <div class={styles["headerCell"]}>{header}</div>}</For>
        </TableLine>
        {props.children}
      </div>
    </span>
  );
}
