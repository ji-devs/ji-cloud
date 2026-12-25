// Closes the window (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:100-110).
// Consumers: the windows of pages/classroom/kidzones. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { onCapture } from "../../../../lib/listen";
import styles from "../kidzones.module.css";
import type { KidZonesState } from "../state";
import { closeDialog } from "../window";

export function CancelButton(props: { state: KidZonesState; label: string }): JSX.Element {
  return (
    <button class={styles["textButton"]} type="button" ref={onCapture("click", () => closeDialog(props.state))}>
      {props.label}
    </button>
  );
}
