// Loading, making, changing and removing KidZones and their students
// (frontend/apps/crates/entry/classroom/src/kidzones/actions.rs).
//
// Consumers: the views of pages/classroom/kidzones. Cases: actions.test.ts.
import type { Class, ClassAgeRange, ClassId, ClassSummary, ClassUpdateRequest, Client, ModuleKind, Student } from "../../../contract/index";
import { classCodeText, COPY_LINK, COPY_NAME } from "../../../ui/kidzone/cards";
import { validateClassName, validateStudentName, defaultModules } from "../../../lib/classmate";
import { createMutable } from "../../../lib/mutable";
import { canCreateClasses } from "../../../lib/paywall";
import { redirectToNoAuth } from "../../../lib/return-page";
import { goToUrl, routeToString } from "../../../lib/routes";
import { dialogLimit } from "../../../ui/paywall-dialog/paywall-dialog";
import * as api from "./api";
import { refreshCreations } from "./creation-actions";
import { refreshGiven } from "./give-actions";
import { parseNames } from "./names";
import { createCreateForm, manageDialog, type CreateForm, type KidZonesDialog, type KidZonesState, type Manage } from "./state";
import { CLOSE_FOCUS_MS, closeDialog, confirmThen, copy, keepFocus, openDialog, queueRequest, refused, runRequest, say, sayOnNextPage, spawn, type LastStep } from "./window";

// Two lines: the dialog makes a paragraph of each.
const STR_PLAN = `KidZones are part of our Pro and school plans.
Upgrade now to give your students their own place to play and create.`;
const STR_CANCEL = "Cancel";
const STR_DELETED = "KidZone deleted.";
const STR_NO_ACTIVITY = "Leave at least one activity on.";

/** A page that cannot load for want of a login leads to it, like the rest of the site. */
function isSignedOut(answer: api.Answer<unknown>): boolean {
  const signedOut = !answer.ok && answer.error === "SignedOut";
  if (signedOut) redirectToNoAuth(401);
  return signedOut;
}

/** Loads what this page shows. `isFirst` also opens the introduction for a teacher with nothing yet. */
export function refresh(state: KidZonesState, isFirst: boolean): void {
  const { page } = state;
  if (page === "Home") return;
  spawn(async (client) => {
    if (page === "List") {
      const answer = await api.listClasses(client);
      if (isSignedOut(answer)) return;
      if (answer.ok && isFirst && answer.value.length === 0) openDialog(state, { kind: "Tour", slide: createMutable(0) });
      state.classes.set(answer.ok ? { kind: "Ready", value: answer.value } : { kind: "Refused", refusal: answer.error });
      // The buttons to choose between current and archived ones are gone with the last archived one.
      if (answer.ok && answer.value.every(({ archivedAt }) => archivedAt === null)) state.showArchived.setNeq(false);
      return;
    }
    const answer = await api.getClass(client, page.classId);
    if (isSignedOut(answer)) return;
    if (!answer.ok) {
      state.class.set({ kind: "Refused", refusal: answer.error });
      return;
    }
    keepFocus(() => state.class.set({ kind: "Ready", value: answer.value }));
    // A student who was removed has nothing left to show.
    if (!answer.value.students.some(({ id }) => id === state.onlyStudent.get())) state.onlyStudent.setNeq(undefined);
    const draw = async (list: Promise<LastStep>): Promise<void> => (await list)();
    await Promise.all([draw(refreshGiven(state, client, page.classId)), draw(refreshCreations(state, client, page.classId))]);
  });
}

export function copyCode(state: KidZonesState, classroom: ClassSummary): void {
  const code = classCodeText(classroom.code);
  void copy(state, code, `Class code ${code} copied.`);
}

/**
 * Makes the "Copy link" buttons in the preview of the cards work. A link signs its student in, so it goes to the clipboard
 * only.
 */
export function copyLinks(state: KidZonesState, preview: Document): void {
  // The page does not hear a key that is pressed in the preview.
  preview.addEventListener("keydown", ({ key }) => {
    if (key === "Escape") closeDialog(state);
  });
  preview.addEventListener("click", ({ target }) => {
    // Not instanceof: the preview's elements belong to another window, so it would fail.
    const button = [...preview.querySelectorAll(`[${COPY_LINK}]`)].find((element) => element === target);
    if (button === undefined) return;
    void copy(state, button.getAttribute(COPY_LINK) ?? "", `Link for ${button.getAttribute(COPY_NAME) ?? ""} copied.`);
  });
}

export function startCreate(state: KidZonesState): void {
  if (!canCreateClasses()) {
    const hasWindow = state.dialog.get() !== undefined;
    closeDialog(state);
    // Once the window is gone and the focus is back: until then nothing else can take it.
    if (hasWindow) setTimeout(() => dialogLimit(STR_PLAN), CLOSE_FOCUS_MS);
    else dialogLimit(STR_PLAN);
    return;
  }
  openDialog(state, { kind: "Create", form: createCreateForm() });
}

export function createClass(state: KidZonesState, form: CreateForm): void {
  const students = parseNames(form.students.get(), []);
  const name = validateClassName(form.name.get());
  if (name === undefined) return form.error.set("Give your KidZone a name.");
  const ageRange = form.age.get();
  if (ageRange === undefined) return form.error.set("Choose how old the students are.");
  if (form.modules.get().length === 0) return form.error.set(STR_NO_ACTIVITY);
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
    queueRequest(state, async (client) => {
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
    queueRequest(state, async (client) => {
      const answer = await api.deleteClass(client, id);
      if (!answer.ok) return refused(state, answer.error);
      return () => {
        closeDialog(state);
        if (typeof state.page === "string") {
          say(state, STR_DELETED);
          refresh(state, false);
        } else {
          sayOnNextPage(STR_DELETED);
          goToUrl(routeToString({ Classroom: "Classes" }));
        }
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
    // What was changed meanwhile is not saved yet: it stays as it is shown, and the last change loads the class again.
    if (state.waiting.length === 0) manage.class.set(answer.value);
    refresh(state, false);
    next();
  };
}

/** Shows again what is saved. */
function putBack(manage: Manage): void {
  manage.class.set(manage.class.get());
}

/** Sends a change, then loads the class also after a refusal, so the window shows what is really saved. */
function change(state: KidZonesState, manage: Manage, request: (client: Client) => Promise<api.Answer<unknown>>): void {
  queueRequest(state, async (client) => {
    const result = await request(client);
    // The next change is not saved yet: showing the class now would take it back for a moment.
    if (result.ok && state.waiting.length > 0) return () => undefined;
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
  if (ageRange === manage.class.get().ageRange) return;
  // Another age resets the activities. They show at once, so that one that is changed next starts from them.
  manage.class.update((classroom) => ({ ...classroom, ageRange, modules: [...defaultModules(ageRange)] }));
  update(state, manage, { ageRange });
}

export function setModules(state: KidZonesState, manage: Manage, modules: readonly ModuleKind[]): void {
  if (modules.length === 0) {
    putBack(manage);
    say(state, STR_NO_ACTIVITY);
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
  queueRequest(state, async (client) => {
    const answer = await request(client, manage.class.get().id);
    if (!answer.ok) return refused(state, answer.error);
    return reload(state, client, manage, () => say(state, done));
  });
}

export function openManage(state: KidZonesState, classroom: Class): void {
  openDialog(state, manageDialog(classroom));
}
