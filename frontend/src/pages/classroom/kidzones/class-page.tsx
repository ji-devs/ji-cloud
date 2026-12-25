// One KidZone: its students, what they made, the JIGs given to it, and the way to the cards
// (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:422-565).
//
// Consumers: kidzones. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { For, Show } from "solid-js";
import type { Class, Student } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { linkProps } from "../../../lib/routes";
import { characterUrl } from "../../../ui/kidzone/art";
import { openManage } from "./actions";
import { CreationsSection } from "./creations-section";
import { GivenSection } from "./given-section";
import styles from "./kidzones.module.css";
import { BackLink } from "./parts/back-link";
import { ClassCodeButton } from "./parts/class-code-button";
import { Icon } from "./parts/icon";
import { RefusalNote } from "./parts/refusal-note";
import { cardsDialog, type KidZonesState, type Load } from "./state";
import { openDialog } from "./window";

const STR_BACK = "Back to KidZones";
const STR_LOADING = "Loading";
const STR_ARCHIVED = "Archived. Students can’t sign in.";
const STR_CLASS_CODE = "Class code: ";
const STR_MANAGE = "Manage KidZone";
const STR_STUDENTS = "Students ";
const STR_WHO_SEES = "Only you see full names. Students see first names when they sign in with the class code.";
const STR_ONE_ROW = "Show in one row";
const STR_SEE_ALL = "See all students";
const STR_NO_STUDENTS = "No students yet. Add them in Manage KidZone.";
const STR_INVITE = "Invite your students to KidZone. Everyone gets a card with the class code and their own password.";
const STR_PRINT = "Print the student cards";

/** More students than this get the button that shows them all. */
const ONE_ROW = 5;

export function ClassPage(props: { state: KidZonesState }): JSX.Element {
  return (
    <div>
      <Show when={props.state.class.signal()} keyed>
        {(loaded) => <Loaded state={props.state} loaded={loaded} />}
      </Show>
    </div>
  );
}

function Loaded(props: { state: KidZonesState; loaded: Load<Class> }): JSX.Element {
  const { state, loaded } = props;
  if (loaded.kind === "Loading") return <progress aria-label={STR_LOADING} />;
  if (loaded.kind === "Ready") return <Classroom state={state} classroom={loaded.value} />;
  return (
    <div class={styles["wide"]}>
      <RefusalNote state={state} refusal={loaded.refusal} />
      <p class={styles["centre"]}>
        <a {...linkProps({ Classroom: "Classes" })}>{STR_BACK}</a>
      </p>
    </div>
  );
}

function Classroom(props: { state: KidZonesState; classroom: Class }): JSX.Element {
  const { state, classroom } = props;
  const isArchived = classroom.archivedAt !== null;
  const count = classroom.students.length;
  return (
    <div>
      <div class={styles["band"]}>
        <div class={styles["wide"]}>
          <BackLink route="Classes" label={STR_BACK} />
          <div class={styles["title"]}>
            <h1 dir="auto">{classroom.name}</h1>
            <Show when={!isArchived} fallback={<span>{STR_ARCHIVED}</span>}>
              <span class={styles["classCode"]}>
                {STR_CLASS_CODE}
                <ClassCodeButton state={state} classroom={classroom} />
              </span>
              <button class={[styles["button"], styles["light"]]} type="button" ref={onCapture("click", () => openManage(state, classroom))}>
                <Icon name="fa-light fa-gear" />
                {STR_MANAGE}
              </button>
            </Show>
          </div>
        </div>
      </div>
      <div class={[styles["wide"], styles["heading"]]}>
        <h2>
          {STR_STUDENTS}
          <span>{`(${count})`}</span>
        </h2>
        <p>{STR_WHO_SEES}</p>
        <Show when={count > ONE_ROW}>
          <button class={styles["textButton"]} type="button" ref={onCapture("click", () => state.allStudents.set(!state.allStudents.get()))}>
            {state.allStudents.signal() ? STR_ONE_ROW : STR_SEE_ALL}
          </button>
        </Show>
      </div>
      <div class={styles["students"]}>
        <ul class={[styles["wide"], state.allStudents.signal() ? styles["all"] : undefined]}>
          <For each={classroom.students}>{(student) => <StudentButton state={state} student={student} />}</For>
          <Show when={count === 0}>
            <li class={styles["none"]}>{STR_NO_STUDENTS}</li>
          </Show>
        </ul>
      </div>
      <CreationsSection state={state} classroom={classroom} />
      <GivenSection state={state} classId={classroom.id} isArchived={isArchived} />
      <Show when={!isArchived}>
        <div class={styles["empty"]}>
          <p>{STR_INVITE}</p>
          <button class={[styles["button"], styles["red"]]} type="button" disabled={count === 0} ref={onCapture("click", () => openDialog(state, cardsDialog(classroom)))}>
            <Icon name="fa-light fa-print" />
            {STR_PRINT}
          </button>
        </div>
      </Show>
    </div>
  );
}

/** Shows only this student's JIGs, or everyone's again. */
function StudentButton(props: { state: KidZonesState; student: Student }): JSX.Element {
  const { state, student } = props;
  const { onlyStudent } = state;
  const toggle = (): void => onlyStudent.set(onlyStudent.get() === student.id ? undefined : student.id);
  return (
    <li>
      <button type="button" aria-pressed={onlyStudent.signal() === student.id ? "true" : "false"} ref={onCapture("click", toggle)}>
        <img alt="" src={characterUrl(student.character)} />
        <span dir="auto">{student.name}</span>
      </button>
    </li>
  );
}
