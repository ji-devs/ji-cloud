// What went wrong in the studio (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:253-259).
//
// Legacy behavior: a message of one step still stands on the next
// (frontend/apps/crates/entry/kids/src/kidzone/studio/dom.rs:192, PB-Q-kids-studio-06).
// Consumers: make-step.tsx, say-step.tsx. Cases: studio.test.tsx.
import type { JSX } from "@solidjs/web";
import styles from "../kidzone/styles.module.css";
import type { Studio } from "./state";

export function ErrorLine(props: { studio: Studio }): JSX.Element {
  return (
    <p class={styles["error"]} role="alert">
      {props.studio.error.signal() ?? ""}
    </p>
  );
}
