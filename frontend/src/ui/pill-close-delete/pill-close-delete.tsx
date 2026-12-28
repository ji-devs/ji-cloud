// The round delete button of a PillClose (elements/src/core/pills/pill-close-delete.ts); the click listener is on the
// host. Consumers: publish, admin. Cases: those of its callers.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./pill-close-delete.module.css";

const STR_TIMES = "\u00d7";

export interface PillCloseDeleteProps {
  /** data-testid of the <button>. */
  testId?: string | undefined;
  host?: HostProps | undefined;
}

export function PillCloseDelete(props: PillCloseDeleteProps): JSX.Element {
  const root = hostAttrs("PillCloseDelete", styles["host"], () => props.host);
  return (
    <span {...root}>
      {/* The white space at the edges of the old template (elements/src/core/pills/pill-close-delete.ts:23). */}
      {" "}
      <button class={styles["button"]} form="" data-testid={props.testId}>{STR_TIMES}</button>
      {" "}
    </span>
  );
}
