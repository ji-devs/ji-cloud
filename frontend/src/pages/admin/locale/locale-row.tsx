// The cells of one row of the localization table, or of its head (elements/src/entry/admin/locale/locale-row.ts). Consumers:
// table-headers.tsx, entry-row.tsx.
import type { JSX } from "@solidjs/web";
import styles from "./locale-row.module.css";

export function LocaleRow(props: { even: boolean; children?: JSX.Element }): JSX.Element {
  return <span data-component="LocaleRow" class={styles["row"]} data-even={props.even}>{props.children}</span>;
}
