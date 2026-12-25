// Why a form can't be sent, read out as it appears (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:444-451).
// Consumers: the create, Manage and instructions windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Mutable } from "../../../../lib/mutable";
import styles from "../kidzones.module.css";

export function ErrorLine(props: { error: Mutable<string | undefined> }): JSX.Element {
  const error = (): string | undefined => props.error.signal();
  return (
    <p class={styles["error"]} role="alert" style={{ display: error() === undefined ? "none" : undefined }}>
      {error() ?? ""}
    </p>
  );
}
