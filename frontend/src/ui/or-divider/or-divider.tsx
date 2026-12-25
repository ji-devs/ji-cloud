// "or" between two lines (elements/src/core/dividers/or-divider.ts). Consumers: login, registration. Cases: those of
// its callers. The element's label and path were declared and never shown.
import type { JSX } from "@solidjs/web";
import { hostAttrs, type HostProps } from "../host";
import styles from "./or-divider.module.css";

const STR_OR = "or";

export interface OrDividerProps {
  label?: string | undefined;
  path?: string | undefined;
  host?: HostProps | undefined;
}

export function OrDivider(props: OrDividerProps): JSX.Element {
  const root = hostAttrs("OrDivider", styles["host"], () => props.host);
  return (
    <span {...root}>
      <div class={styles["wrapper"]}>
        <hr class={styles["line"]} />
        <p>{STR_OR}</p>
        <hr class={styles["line"]} />
      </div>
    </span>
  );
}
