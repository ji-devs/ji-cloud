// What just happened, for five seconds (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:79-86). A page and its
// open window each have one with the same text, because the window covers the page's.
// Consumers: kidzones, window-frame. Cases: ../kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import styles from "../kidzones.module.css";
import type { KidZonesState } from "../state";

export function Toast(props: { state: KidZonesState }): JSX.Element {
  const toast = (): string | undefined => props.state.toast.signal();
  return (
    <div class={styles["toast"]} role="status" style={{ display: toast() === undefined ? "none" : undefined }}>
      {toast() ?? ""}
    </div>
  );
}
