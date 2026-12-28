// One row of an admin table: its children are cells of the table's grid (elements/src/entry/admin/tables/table-line.ts).
// Consumers: the curation, image, users and schools tables. Cases: tables.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./table-line.module.css";

export interface TableLineProps {
  /**
   * The gray rows, once `:host(:nth-child(even))`. The old count included the siblings that were slotted elsewhere in
   * the table's element (search, controls, loader), so each table works it out from its own list of children.
   */
  even?: boolean | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function TableLine(props: TableLineProps): JSX.Element {
  const root = hostAttrs("TableLine", styles["host"], () => props.host);
  return (
    <span {...root} data-even={props.even === true}>
      {props.children}
    </span>
  );
}
