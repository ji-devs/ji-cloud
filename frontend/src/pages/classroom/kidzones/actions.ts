// Loading, making, changing and removing KidZones and their students
// (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs).
//
// Consumers: the views of pages/classroom/kidzones. Cases: actions.test.ts.
import type { Class, ClassAgeRange, ClassId, ClassSummary, ClassUpdateRequest, Client, ModuleKind, Student } from "../../../contract/index";
import { classCodeText, COPY_LINK, COPY_NAME } from "../../../ui/kidzone/cards";
import { validateClassName, validateStudentName } from "../../../lib/classmate";
import { writeText } from "../../../lib/clipboard";
import { createMutable } from "../../../lib/mutable";
import { canCreateClasses } from "../../../lib/paywall";
import { goToUrl, routeToString } from "../../../lib/routes";
import { dialogLimit } from "../../../ui/paywall-dialog/paywall-dialog";
import * as api from "./api";
import { refreshCreations } from "./creation-actions";
import { refreshGiven } from "./give-actions";
import { parseNames } from "./names";
import { createCreateForm, manageDialog, type CreateForm, type KidZonesDialog, type KidZonesState, type Manage } from "./state";
import { closeDialog, confirmThen, openDialog, refused, runRequest, say, spawn, type LastStep } from "./window";

// Two lines: the dialog makes a paragraph of each.
const STR_PLAN = `KidZones are part of our Pro and school plans.
Upgrade now to give your students their own place to play and create.`;
const STR_CANCEL = "Cancel";

/** Loads what this page shows. `isFirst` also opens the introduction for a teacher with nothing yet. */
export function refresh(state: KidZonesState, isFirst: boolean): void {
  const { page } = state;
  if (page === "Home") return;
  spawn(async (client) => {
    if (page === "List") {
      const answer = await api.listClasses(client);
      if (answer.ok && isFirst && answer.value.length === 0) openDialog(state, { kind: "Tour", slide: createMutable(0) });
      state.classes.set(answer.ok ? { kind: "Ready", value: answer.value } : { kind: "Refused", refusal: answer.error });
      // The buttons to choose between current and archived ones are gone with the last archived one.
      if (answer.ok && answer.value.every(({ archivedAt }) => archivedAt === null)) state.showArchived.setNeq(false);
      return;
    }
    const answer = await api.getClass(client, page.classId);
    if (!answer.ok) {
      state.class.set({ kind: "Refused", refusal: answer.error });
      return;
    }
    state.class.set({ kind: "Ready", value: answer.value });
    const draw = async (list: Promise<LastStep>): Promise<void> => (await list)();
    await Promise.all([draw(refreshGiven(state, client, page.classId)), draw(refreshCreations(state, client, page.classId))]);
  });
}

/**
 * Legacy behavior: "copied" is said without waiting for the clipboard
 * (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:132-135, PB-Q-classroom-kidzones-17).
 */
export function copyCode(state: KidZonesState, classroom: ClassSummary): void {
  const code = classCodeText(classroom.code);
  writeText(code);
  say(state, `Class code ${code} copied.`);
}

/**
 * Makes the "Copy link" buttons in the preview of the cards work. A link signs its student in, so it goes to the clipboard
 * only.
 */
export function copyLinks(state: KidZonesState, preview: Document): void {
  preview.addEventListener("click", ({ target }) => {
    // Not instanceof: the preview's elements belong to another window, so it would fail.
    const button = [...preview.querySelectorAll(`[${COPY_LINK}]`)].find((element) => element === target);
    if (button === undefined) return;
    writeText(button.getAttribute(COPY_LINK) ?? "");
    say(state, `Link for ${button.getAttribute(COPY_NAME) ?? ""} copied.`);
  });
}

/**
 * Legacy behavior: from the introduction, the plan message is shown while that window still makes everything behind it
 * inert, so it does not get the focus, which ends on the body
 * (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:159-169, PB-Q-classroom-kidzones-28).
 */
export function startCreate(state: KidZonesState): void {
  if (!canCreateClasses()) {
    dialogLimit(STR_PLAN);
    closeDialog(state);
    return;
  }
  openDialog(state, { kind: "Create", form: createCreateForm() });
}

/**
 * Legacy behavior: a class without any activity is sent, and refused as if the connection had failed
 * (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:192-206, PB-Q-classroom-kidzones-12).
 */
export function createClass(state: KidZonesState, form: CreateForm): void {
  const students = parseNames(form.students.get(), []);
  const name = validateClassName(form.name.get());
  if (name === undefined) return form.error.set("Give your KidZone a name.");
  const ageRange = form.age.get();
  if (ageRange === undefined) return form.error.set("Choose how old the students are.");
  if (students.problem !== undefined) return form.error.set(students.problem);
  if (students.names.length === 0) return form.error.set("Add at least one student name.");
  form.error.set(undefined);
  const request = { name, ageRange, modules: [...form.modules.get()], students: [...students.names] };
  runRequest(state, async (client) => {
    const answer = await api.createClass(client, request);
    return () => {
      if (answer.ok) {
        refresh(state, false);
        openDialog(state, { kind: "Live", class: answer.value });
      }
      // The form stays open with everything the teacher typed.
      else form.error.set(api.refusalMessage(answer.error));
    };
  });
}

/** Leaves the "your KidZone is live" message for the new class's page. */
export function goToClass(state: KidZonesState, id: ClassId): void {
  closeDialog(state);
  const { page } = state;
  if (typeof page === "string" || page.classId !== id) goToUrl(routeToString({ Classroom: { Class: id } }));
}

/** Opens a window that needs the whole class, from the list. */
export function openWithClass(state: KidZonesState, id: ClassId, dialog: (classroom: Class) => KidZonesDialog): void {
  runRequest(state, async (client) => {
    const answer = await api.getClass(client, id);
    if (!answer.ok) return refused(state, answer.error);
    return () => openDialog(state, dialog(answer.value));
  });
}

export function archiveClass(state: KidZonesState, classroom: ClassSummary): void {
  state.menu.set(undefined);
  const { id, name } = classroom;
  const question = {
    title: `Archive ${name}?`,
    message: "Students can’t sign in any more. You can still see the KidZone and everything in it. This can’t be undone.",
    confirmText: "Archive",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () =>
    runRequest(state, async (client) => {
      const answer = await api.archiveClass(client, id);
      if (!answer.ok) return refused(state, answer.error);
      return () => {
        closeDialog(state);
        refresh(state, false);
        say(state, "KidZone archived.");
      };
    }),
  );
}

export function deleteClass(state: KidZonesState, classroom: ClassSummary): void {
  state.menu.set(undefined);
  const { id, name } = classroom;
  const question = {
    title: `Delete ${name}?`,
    message: "The KidZone, its students and everything they made will be gone for good. This can’t be undone.",
    confirmText: "Delete",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () =>
    runRequest(state, async (client) => {
      const answer = await api.deleteClass(client, id);
      if (!answer.ok) return refused(state, answer.error);
      return () => {
        closeDialog(state);
        // Legacy behavior: from the class page nobody sees it, because the list has a toast of its own
        // (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:271-281, PB-Q-classroom-kidzones-11).
        say(state, "KidZone deleted.");
        if (typeof state.page === "string") refresh(state, false);
        else goToUrl(routeToString({ Classroom: "Classes" }));
      };
    }),
  );
}

// The Manage window

/** Fetches the class again for the Manage window, updates the page behind it, and then does `next`. */
async function reload(state: KidZonesState, client: Client, manage: Manage, next: LastStep): Promise<LastStep> {
  const answer = await api.getClass(client, manage.class.get().id);
  if (!answer.ok) return refused(state, answer.error);
  return () => {
    manage.class.set(answer.value);
    refresh(state, false);
    next();
  };
}

/** Draws the upper part of the window again, which puts back what is saved. */
function putBack(manage: Manage): void {
  manage.class.set(manage.class.get());
}

/**
 * Sends a change, then loads the class also after a refusal, so the window shows what is really saved.
 * Legacy behavior: a name still being typed when the window is drawn again is saved as it stands, without the letters
 * that follow (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs:119-130, 290-315, PB-Q-classroom-kidzones-30).
 */
function change(state: KidZonesState, manage: Manage, request: (client: Client) => Promise<api.Answer<unknown>>): void {
  runRequest(state, async (client) => {
    const result = await request(client);
    return reload(state, client, manage, result.ok ? () => say(state, "Saved.") : refused(state, result.error));
  });
}

function update(state: KidZonesState, manage: Manage, request: Partial<ClassUpdateRequest>): void {
  const { id } = manage.class.get();
  change(state, manage, (client) => api.updateClass(client, id, request));
}

export function renameClass(state: KidZonesState, manage: Manage, typed: string): void {
  const name = validateClassName(typed);
  if (name === undefined) {
    putBack(manage);
    say(state, "A KidZone needs a name.");
  } else if (name !== manage.class.get().name) update(state, manage, { name });
}

export function setAge(state: KidZonesState, manage: Manage, ageRange: ClassAgeRange): void {
  if (ageRange !== manage.class.get().ageRange) update(state, manage, { ageRange });
}

export function setModules(state: KidZonesState, manage: Manage, modules: readonly ModuleKind[]): void {
  if (modules.length === 0) {
    putBack(manage);
    say(state, "Leave at least one activity on.");
  } else update(state, manage, { modules: [...modules] });
}

export function addStudents(state: KidZonesState, manage: Manage): void {
  const classroom = manage.class.get();
  const existing = classroom.students.map((student) => student.name);
  const { names, problem } = parseNames(manage.add.get(), existing);
  if (problem !== undefined) return manage.error.set(problem);
  if (names.length === 0) return manage.error.set("Type at least one name.");
  manage.error.set(undefined);
  runRequest(state, async (client) => {
    const answer = await api.addStudents(client, classroom.id, names);
    return () => {
      if (answer.ok) {
        manage.class.set(answer.value);
        manage.add.set("");
        refresh(state, false);
        say(state, `${names.length} ${names.length === 1 ? "student" : "students"} added. Remember to print their cards.`);
      } else manage.error.set(api.refusalMessage(answer.error));
    };
  });
}

export function renameStudent(state: KidZonesState, manage: Manage, student: Student, typed: string): void {
  const name = validateStudentName(typed);
  if (name === undefined) {
    putBack(manage);
    say(state, "A student needs a name.");
    return;
  }
  if (name === student.name) return;
  const { id } = manage.class.get();
  change(state, manage, (client) => api.renameStudent(client, id, student.id, name));
}

export function removeStudent(state: KidZonesState, manage: Manage, student: Student): void {
  const question = {
    title: `Remove ${student.name}?`,
    message: "The student and everything they made will be gone for good.",
    confirmText: "Remove",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () =>
    changeStudent(state, manage, `${student.name} removed.`, (client, id) => api.deleteStudent(client, id, student.id)),
  );
}

export function newPassword(state: KidZonesState, manage: Manage, student: Student): void {
  const question = {
    title: `New password for ${student.name}?`,
    message: "Their old password and card stop working, so print a new card.",
    confirmText: "New password",
    cancelText: STR_CANCEL,
  };
  confirmThen(question, () =>
    changeStudent(state, manage, `New password for ${student.name}. Print a new card.`, (client, id) => api.newPassword(client, id, student.id)),
  );
}

/** Loads the class again only when the change was made. */
function changeStudent(state: KidZonesState, manage: Manage, done: string, request: (client: Client, id: ClassId) => Promise<api.Answer<unknown>>): void {
  runRequest(state, async (client) => {
    const answer = await request(client, manage.class.get().id);
    if (!answer.ok) return refused(state, answer.error);
    return reload(state, client, manage, () => say(state, done));
  });
}

export function openManage(state: KidZonesState, classroom: Class): void {
  openDialog(state, manageDialog(classroom));
}
