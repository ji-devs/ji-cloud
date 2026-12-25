// One KidZone in the list, with the menu of its three dots
// (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:300-403).
//
// Consumers: class-list. Cases: kidzones.test.tsx.
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import type { ClassId, ClassSummary } from "../../../contract/index";
import { onCapture } from "../../../lib/listen";
import { linkProps } from "../../../lib/routes";
import { archiveClass, deleteClass, openWithClass } from "./actions";
import styles from "./kidzones.module.css";
import { AGE_LABELS } from "./names";
import { ClassCodeButton } from "./parts/class-code-button";
import { Icon } from "./parts/icon";
import { cardsDialog, manageDialog, type KidZonesState } from "./state";
import { closeDialog, rememberOpener } from "./window";

const STR_STUDENTS = "Students ";
const STR_ARCHIVED = "Archived";
const STR_MANAGE = "Manage";
const STR_PRINT = "Print cards";
const STR_ARCHIVE = "Archive";
const STR_DELETE = "Delete";

const COLOURS = ["c0", "c1", "c2", "c3", "c4", "c5"];

/** The sum of the id's bytes picks the colour. */
function colourOf(id: ClassId): string {
  const bytes = id.replaceAll("-", "").match(/../g) ?? [];
  const sum = bytes.reduce((total, byte) => total + Number.parseInt(byte, 16), 0);
  return COLOURS[sum % COLOURS.length] ?? "";
}

export function ClassCard(props: { state: KidZonesState; classroom: ClassSummary }): JSX.Element {
  const { state, classroom } = props;
  const { id } = classroom;
  const isOpen = (): boolean => state.menu.signal() === id;
  // Legacy behavior: the list's own click listener has closed the menu before this one looks, so the dots open it again
  // (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:329-334, PB-Q-classroom-kidzones-02).
  const toggle = (): void => {
    const wasOpen = state.menu.get() === id;
    rememberOpener(state);
    state.menu.set(wasOpen ? undefined : id);
  };
  return (
    <article class={[styles["zone"], styles[colourOf(id)]]}>
      <div class={styles["count"]}>
        <span>
          {STR_STUDENTS}
          <b>{String(classroom.studentCount)}</b>
        </span>
        <small>{`Ages: ${AGE_LABELS[classroom.ageRange].toLowerCase()}`}</small>
      </div>
      <button class={styles["dots"]} type="button" aria-label={`More for ${classroom.name}`} aria-expanded={isOpen() ? "true" : "false"} ref={onCapture("click", toggle)}>
        <Icon name="fa-solid fa-ellipsis-vertical" />
      </button>
      <Show when={isOpen()}>
        <Menu state={state} classroom={classroom} />
      </Show>
      <a class={styles["open"]} dir="auto" {...linkProps({ Classroom: { Class: id } })}>
        {classroom.name}
      </a>
      <Show when={classroom.archivedAt === null} fallback={<span class={styles["code"]}>{STR_ARCHIVED}</span>}>
        <ClassCodeButton state={state} classroom={classroom} />
      </Show>
    </article>
  );
}

function Menu(props: { state: KidZonesState; classroom: ClassSummary }): JSX.Element {
  const { state, classroom } = props;
  // Legacy behavior: Escape works only while focus is in the menu, not on the dots that opened it
  // (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:365-372, PB-Q-classroom-kidzones-03).
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    state.menu.set(undefined);
    closeDialog(state);
  };
  return (
    <div class={styles["menu"]} ref={onCapture("keydown", onKey)}>
      <Show when={classroom.archivedAt === null}>
        <MenuItem label={STR_MANAGE} icon="fa-light fa-gear" onChoose={() => openWithClass(state, classroom.id, manageDialog)} />
        {/* Legacy behavior: also without students, which gives an empty sheet
            (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:381-387, PB-Q-classroom-kidzones-22). */}
        <MenuItem label={STR_PRINT} icon="fa-light fa-print" onChoose={() => openWithClass(state, classroom.id, cardsDialog)} />
        <MenuItem label={STR_ARCHIVE} icon="fa-light fa-box-archive" onChoose={() => archiveClass(state, classroom)} />
      </Show>
      <MenuItem isDanger label={STR_DELETE} icon="fa-light fa-trash-can" onChoose={() => deleteClass(state, classroom)} />
    </div>
  );
}

function MenuItem(props: { label: string; icon: string; isDanger?: boolean; onChoose: () => void }): JSX.Element {
  let button: HTMLButtonElement | undefined;
  // Legacy behavior: a real click does nothing. The list's click listener, which runs first, closes the menu; the page
  // is drawn before the browser gets to the item, and an item that is gone does not listen. Only a scripted click, which
  // leaves no time for drawing, reaches it
  // (frontend/apps/crates/entry/classroom/src/kidzones/dom.rs:158-162, 355-405, PB-Q-classroom-kidzones-01).
  const choose = (): void => {
    if (button?.isConnected === true) props.onChoose();
  };
  return (
    <button
      class={props.isDanger === true ? styles["danger"] : undefined}
      type="button"
      ref={[
        (element: HTMLButtonElement) => {
          button = element;
        },
        onCapture("click", choose),
      ]}
    >
      <span class={styles["item"]}>
        <Icon name={props.icon} />
        {props.label}
      </span>
    </button>
  );
}
