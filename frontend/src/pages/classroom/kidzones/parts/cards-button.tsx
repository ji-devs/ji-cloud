// Opens the student cards in place of the window it is in
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:112-124).
// Consumers: the live and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import type { Class } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import styles from "../kidzones.module.css";
import { cardsDialog, type KidZonesState } from "../state";
import { openDialog } from "../window";
import { Icon } from "./icon";

const STR_PRINT = "Print student cards";

export function CardsButton(props: { state: KidZonesState; classroom: Class }): JSX.Element {
  return (
    <button class={styles["button"]} type="button" disabled={props.classroom.students.length === 0} ref={onCapture("click", () => openDialog(props.state, cardsDialog(props.classroom)))}>
      <Icon name="fa-light fa-print" />
      {STR_PRINT}
    </button>
  );
}
