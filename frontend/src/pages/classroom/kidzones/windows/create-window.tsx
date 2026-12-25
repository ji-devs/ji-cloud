// The form of a new KidZone (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:179-210).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ClassAgeRange } from "../../../../contract/index";
import { defaultModules } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { createClass } from "../actions";
import styles from "../kidzones.module.css";
import { AgeButtons } from "../parts/age-buttons";
import { CancelButton } from "../parts/cancel-button";
import { ErrorLine } from "../parts/error-line";
import { ModuleSwitches } from "../parts/module-switches";
import { NameField } from "../parts/name-field";
import { NamesField } from "../parts/names-field";
import type { CreateForm, KidZonesState } from "../state";

const STR_STUDENTS = "Add student names";
const STR_CANCEL = "Cancel";
const STR_SAVE = "Save";
const STR_SAVING = "Saving…";

export function CreateWindow(props: { state: KidZonesState; form: CreateForm }): JSX.Element {
  const { state, form } = props;
  const submit = (event: Event): void => {
    event.preventDefault();
    createClass(state, form);
  };
  const chooseAge = (age: ClassAgeRange): void => {
    form.age.set(age);
    form.modules.set(defaultModules(age));
  };
  return (
    <form ref={onCapture("submit", submit, { passive: false })}>
      <NameField name={form.name.get()} onInputName={form.name.setNeq} />
      <AgeButtons age={form.age.signal()} onChooseAge={chooseAge} />
      <Show when={form.age.signal() !== undefined}>
        <ModuleSwitches modules={form.modules.signal()} onChangeModules={form.modules.set} />
      </Show>
      <NamesField label={STR_STUDENTS} names={form.students} existing={[]} />
      <ErrorLine error={form.error} />
      <div class={styles["actions"]}>
        <CancelButton state={state} label={STR_CANCEL} />
        <button class={styles["button"]} type="submit" disabled={state.busy.signal()}>
          {state.busy.signal() ? STR_SAVING : STR_SAVE}
        </button>
      </div>
    </form>
  );
}
