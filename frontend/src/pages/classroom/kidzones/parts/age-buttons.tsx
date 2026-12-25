// How old the students are (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:511-541).
// Consumers: the create and Manage windows. Cases: ../windows/windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For } from "solid-js";
import type { ClassAgeRange } from "../../../../contract/index";
import { onCapture } from "../../../../lib/listen";
import styles from "../kidzones.module.css";
import { AGE_LABELS } from "../names";

const STR_LEGEND = "How old are the students?";
const STR_RESETS = "Changing this resets the activities below to the usual ones for the age.";
const STR_NOT_SURE = "Not sure, or a mixed class? Choose the youngest age.";

const AGES: readonly ClassAgeRange[] = ["upToSix", "sevenToNine", "tenAndOver"];

export interface AgeButtonsProps {
  age: ClassAgeRange | undefined;
  onChooseAge: (age: ClassAgeRange) => void;
}

export function AgeButtons(props: AgeButtonsProps): JSX.Element {
  return (
    <fieldset class={styles["ages"]}>
      <legend>{STR_LEGEND}</legend>
      <div class={styles["filter"]}>
        <For each={AGES}>
          {(age) => (
            <button type="button" aria-pressed={props.age === age ? "true" : "false"} ref={onCapture("click", () => props.onChooseAge(age))}>
              {AGE_LABELS[age]}
            </button>
          )}
        </For>
      </div>
      <p class={styles["note"]}>{props.age === undefined ? STR_NOT_SURE : STR_RESETS}</p>
    </fieldset>
  );
}
