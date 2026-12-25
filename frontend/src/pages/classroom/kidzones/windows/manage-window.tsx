// Everything a teacher can change in a KidZone; each change is saved at once
// (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:315-441).
//
// Consumers: window-frame. Cases: windows.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Class, Student } from "../../../../contract/index";
import { MAX_STUDENT_NAME_CHARS } from "../../../../lib/classmate";
import { onCapture } from "../../../../lib/listen";
import { emitted, routedMemo } from "../../../../lib/routed";
import { characterUrl } from "../../../../ui/kidzone/art";
import { typedText } from "../../../../ui/kidzone/typed-text";
import { addStudents, archiveClass, deleteClass, newPassword, removeStudent, renameClass, renameStudent, setAge, setModules } from "../actions";
import styles from "../kidzones.module.css";
import { AgeButtons } from "../parts/age-buttons";
import { CardsButton } from "../parts/cards-button";
import { ErrorLine } from "../parts/error-line";
import { Icon } from "../parts/icon";
import { ModuleSwitches } from "../parts/module-switches";
import { NameField } from "../parts/name-field";
import { NamesField } from "../parts/names-field";
import type { KidZonesState, Manage } from "../state";
import { openDialog } from "../window";

const STR_MORE_STUDENTS = "Add more students";
const STR_ADD = "Add students";
const STR_STUDENTS = "Students and passwords";
const STR_ARCHIVE = "Archive KidZone";
const STR_DELETE = "Delete KidZone";
const STR_STUDENT_NAME = "Student name";
const STR_PASSWORD = "Password ";
const STR_NEW_PASSWORD = "New password";
const STR_PRINT_CARD = "Print card";
const STR_REMOVE = "Remove student";

interface ManageWindowProps {
  state: KidZonesState;
  manage: Manage;
}

export function ManageWindow(props: ManageWindowProps): JSX.Element {
  const { state, manage } = props;
  // Boxed: setting the same class again draws it again, which puts back what is saved.
  // Legacy behavior: so every answer takes the focus and closes the Hebrew keys
  // (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:340-342, PB-Q-classroom-kidzones-08).
  const shown = routedMemo(() => ({ classroom: manage.class.signal() }));
  const submit = (event: Event): void => {
    event.preventDefault();
    addStudents(state, manage);
  };
  return (
    <div>
      <Show when={emitted(shown)} keyed>
        {({ classroom }) => <Saved state={state} manage={manage} classroom={classroom} />}
      </Show>
      <form class={styles["add"]} ref={onCapture("submit", submit, { passive: false })}>
        {/* Legacy behavior: compares with the students at the time the window opened
            (frontend/apps/crates/entry/classroom/src/kidzones/dialogs.rs:349-353, PB-Q-classroom-kidzones-09). */}
        <NamesField label={STR_MORE_STUDENTS} names={manage.add} existing={manage.class.get().students.map((student) => student.name)} />
        <ErrorLine error={manage.error} />
        <div class={styles["actions"]}>
          <button class={styles["button"]} type="submit" disabled={state.busy.signal()}>
            {STR_ADD}
          </button>
          <Show when={emitted(shown)} keyed>
            {({ classroom }) => <CardsButton state={state} classroom={classroom} />}
          </Show>
        </div>
      </form>
    </div>
  );
}

function Saved(props: ManageWindowProps & { classroom: Class }): JSX.Element {
  const { state, manage, classroom } = props;
  return (
    <div>
      <NameField name={classroom.name} onSaveName={(name) => renameClass(state, manage, name)} />
      <AgeButtons age={classroom.ageRange} onChooseAge={(age) => setAge(state, manage, age)} />
      <ModuleSwitches modules={classroom.modules} onChangeModules={(modules) => setModules(state, manage, modules)} />
      <h3>{STR_STUDENTS}</h3>
      <ul class={styles["roster"]}>
        <For each={classroom.students}>{(student) => <RosterRow state={state} manage={manage} student={student} />}</For>
      </ul>
      <div class={styles["actions"]}>
        <button class={styles["textButton"]} type="button" ref={onCapture("click", () => archiveClass(state, classroom))}>
          {STR_ARCHIVE}
        </button>
        <button class={[styles["textButton"], styles["danger"]]} type="button" ref={onCapture("click", () => deleteClass(state, classroom))}>
          {STR_DELETE}
        </button>
      </div>
    </div>
  );
}

function RosterRow(props: ManageWindowProps & { student: Student }): JSX.Element {
  const { state, manage, student } = props;
  let input: HTMLInputElement | undefined;
  const printCard = (): void => {
    const classroom = manage.class.get();
    openDialog(state, { kind: "Cards", class: { ...classroom, students: classroom.students.filter(({ id }) => id === student.id) } });
  };
  return (
    <li>
      <img alt="" src={characterUrl(student.character)} />
      <div>
        <input
          dir="auto"
          maxlength={MAX_STUDENT_NAME_CHARS}
          aria-label={STR_STUDENT_NAME}
          ref={[
            (element: HTMLInputElement) => {
              input = element;
              element.value = student.name;
            },
            onCapture("change", () => renameStudent(state, manage, student, typedText(input))),
          ]}
        />
        <span>
          {STR_PASSWORD}
          <b>{student.password}</b>
        </span>
      </div>
      <button class={styles["textButton"]} type="button" aria-label={`New password for ${student.name}`} ref={onCapture("click", () => newPassword(state, manage, student))}>
        {STR_NEW_PASSWORD}
      </button>
      <button class={styles["textButton"]} type="button" title={STR_PRINT_CARD} aria-label={`Print the card for ${student.name}`} ref={onCapture("click", printCard)}>
        <Icon name="fa-light fa-print" />
      </button>
      <button
        class={[styles["textButton"], styles["danger"]]}
        type="button"
        title={STR_REMOVE}
        aria-label={`Remove ${student.name}`}
        ref={onCapture("click", () => removeStudent(state, manage, student))}
      >
        <Icon name="fa-light fa-trash-can" />
      </button>
    </li>
  );
}
