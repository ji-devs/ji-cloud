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
  const toggle = (): void => {
    const wasOpen = state.menu.get() === id;
    rememberOpener(state);
    state.menu.set(wasOpen ? undefined : id);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || state.menu.get() !== id) return;
    state.menu.set(undefined);
    closeDialog(state);
  };
  return (
    <article class={[styles["zone"], styles[colourOf(id)]]} ref={onCapture("keydown", onKey)}>
      <div class={styles["count"]}>
        <span>
          {STR_STUDENTS}
          <b>{String(classroom.studentCount)}</b>
        </span>
        <small>{`Ages: ${AGE_LABELS[classroom.ageRange].toLowerCase()}`}</small>
      </div>
      <button class={styles["dots"]} type="button" data-class-menu aria-label={`More for ${classroom.name}`} aria-expanded={isOpen() ? "true" : "false"} ref={onCapture("click", toggle)}>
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
  return (
    <div class={styles["menu"]} data-class-menu>
      <Show when={classroom.archivedAt === null}>
        <MenuItem state={state} label={STR_MANAGE} icon="fa-light fa-gear" onChoose={() => openWithClass(state, classroom.id, manageDialog)} />
        <MenuItem state={state} label={STR_PRINT} icon="fa-light fa-print" isDisabled={classroom.studentCount === 0} onChoose={() => openWithClass(state, classroom.id, cardsDialog)} />
        <MenuItem state={state} label={STR_ARCHIVE} icon="fa-light fa-box-archive" onChoose={() => archiveClass(state, classroom)} />
      </Show>
      <MenuItem state={state} isDanger label={STR_DELETE} icon="fa-light fa-trash-can" onChoose={() => deleteClass(state, classroom)} />
    </div>
  );
}

function MenuItem(props: { state: KidZonesState; label: string; icon: string; isDanger?: boolean; isDisabled?: boolean; onChoose: () => void }): JSX.Element {
  const choose = (): void => {
    props.state.menu.set(undefined);
    props.onChoose();
  };
  return (
    <button
      class={props.isDanger === true ? styles["danger"] : undefined}
      type="button"
      disabled={props.isDisabled === true}
      ref={onCapture("click", choose)}
    >
      <span class={styles["item"]}>
        <Icon name={props.icon} />
        {props.label}
      </span>
    </button>
  );
}
