// The "Sort by" control of the admin tables (elements/src/entry/admin/tables/order-by.ts).
// Consumers: the curation tables. Cases: tables.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./order-by.module.css";

const STR_SORT_BY = "Sort by";

export interface TableOrderByProps {
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function TableOrderBy(props: TableOrderByProps): JSX.Element {
  const root = hostAttrs("TableOrderBy", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span>{STR_SORT_BY}</span>
      {props.children}
    </span>
  );
}
