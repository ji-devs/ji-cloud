// The layout of the image table: the search, the controls, the head and the rows (elements/src/entry/admin/images/table.ts).
// Consumer: image-table.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import { hostAttrs } from "../../../ui/host";
import { TableLine } from "../tables/table-line";
import styles from "./admin-table-image.module.css";

const STR_HEADERS: readonly string[] = ["", "Image", "Name", "Description", "Is premium", "Styles", "Tags", "Age ranges", "Affiliations", "Categories"];

export interface AdminTableImageProps {
  search: JSX.Element;
  controls: JSX.Element;
  /** The rows. */
  children?: JSX.Element;
}

export function AdminTableImage(props: AdminTableImageProps): JSX.Element {
  const root = hostAttrs("AdminTableImage", undefined, () => undefined);
  return (
    <span {...root}>
      <div class={styles["controls"]}>
        {props.search}
        <div class={styles["filterControls"]}>{props.controls}</div>
      </div>
      <div class={styles["table"]}>
        <TableLine>
          <For each={STR_HEADERS}>{(header) => <div class={styles["headerCell"]}>{header}</div>}</For>
        </TableLine>
        {props.children}
      </div>
    </span>
  );
}
