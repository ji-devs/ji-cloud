// The page control of an admin table: back, the page select, next (elements/src/entry/admin/tables/pagination.ts, the
// element table-pagination-jig, the only pagination element that was registered).
// Consumers: the tables whose Rust renders table-pagination-jig. Cases: tables.test.tsx.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../../../ui/host";
import styles from "./pagination.module.css";

const STR_PAGE = "Page";

export interface TablePaginationProps {
  back?: JSX.Element;
  next?: JSX.Element;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function TablePagination(props: TablePaginationProps): JSX.Element {
  const root = hostAttrs("TablePagination", styles["host"], () => props.host);
  return (
    <span {...root}>
      <span>{STR_PAGE}</span>
      {props.back}
      {props.children}
      {props.next}
    </span>
  );
}
