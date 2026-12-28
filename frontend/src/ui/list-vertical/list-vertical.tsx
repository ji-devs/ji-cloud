// A list with a small heading (elements/src/core/lists/list-vertical.ts). Consumers: registration step 3, admin images.
// Cases: list-vertical.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { hostAttrs, type HostProps } from "../host";
import styles from "./list-vertical.module.css";

export interface ListVerticalProps {
  label?: string | undefined;
  error?: boolean | undefined;
  children?: JSX.Element;
  host?: HostProps | undefined;
}

export function ListVertical(props: ListVerticalProps): JSX.Element {
  const root = hostAttrs("ListVertical", styles["host"], () => props.host);
  return (
    <span {...root}>
      {/* A second <main> inside the page's own. */}
      <main class={{ [styles["error"] ?? ""]: props.error === true }}>
        <Show when={(props.label ?? "") !== ""}>
          <p class={styles["label"]}>{props.label}</p>
        </Show>
        <ul class={styles["list"]}>{props.children}</ul>
      </main>
    </span>
  );
}
