// The requests for one school (frontend/apps/crates/entry/admin/src/schools/details/actions.rs).
//
// Consumers: school-details, members. Cases: ../schools.test.tsx.
import type { Answer, UserId } from "../../../../contract/index";
import { panic } from "../../../../lib/crash";
import { isDebugLog, REMOTE_TARGET } from "../../../../lib/env";
import { toastOnAccountErr } from "../../../../ui/payment-toasts/payment-toasts";
import { navigateTo } from "../actions";
import { adminSchoolToEditableAdminSchool, editableAdminSchoolToRequest, type SchoolDetailsState } from "./state";

const NOT_IMPLEMENTED = "not yet implemented";

const logError = (error: unknown): void => {
  if (isDebugLog(REMOTE_TARGET)) console.error(`Error: ${JSON.stringify(error)}`);
};

/**
 * Legacy behavior: a failure is a crash, and what was typed but not saved is lost (schools/details/actions.rs:28-37,
 * PB-Q-admin-people-37, PB-Q-admin-people-38).
 */
function takeSchool(state: SchoolDetailsState, answer: Answer<"admin.GetAdminSchoolAccount">): void {
  if (!answer.ok) panic(NOT_IMPLEMENTED);
  state.school.set(adminSchoolToEditableAdminSchool(answer.value.school));
  state.account.set(answer.value.account);
  state.users.set(answer.value.users);
}

export function loadData(state: SchoolDetailsState): void {
  state.parent.loader.load(async (run, client) => {
    takeSchool(state, await run(client.withAuth("admin.GetAdminSchoolAccount", { school_id: state.schoolId })));
  });
}

/** Legacy behavior: a failure is a crash (schools/details/actions.rs:55-56, PB-Q-admin-people-41). */
export function inviteSchoolUsers(state: SchoolDetailsState, data: string): void {
  state.currentAction.set("AddingUsers");
  state.parent.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("admin.InviteUsers", {}, { school_id: state.schoolId, data }));
    if (!answer.ok) panic(NOT_IMPLEMENTED);
    state.currentAction.set({ failures: answer.value.failures });
    loadData(state);
  });
}

/** Legacy behavior: a failure is only logged (schools/details/actions.rs:73-75, PB-Q-admin-people-34). */
export function setVerified(state: SchoolDetailsState): void {
  const school = state.school.get();
  if (school === null) return;
  state.parent.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("admin.VerifySchool", {}, { school_id: school.id, verified: true }));
    if (answer.ok) navigateTo(state.parent, "Table");
    else logError(answer.error);
  });
}

/** Legacy behavior: a failure is only logged (schools/details/actions.rs:88-90, PB-Q-admin-people-40). */
export function saveSchool(state: SchoolDetailsState): void {
  const school = state.school.get();
  if (school === null) return;
  state.parent.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("account.UpdateSchoolAccount", { school_id: school.id }, editableAdminSchoolToRequest(school)));
    if (answer.ok) navigateTo(state.parent, "Table");
    else logError(answer.error);
  });
}

/** Legacy behavior: at once and without a question; the school is read again also after a failure (schools/details/actions.rs:97-124, PB-Q-admin-people-42). */
export function removeUserFromSchool(state: SchoolDetailsState, userId: UserId): void {
  const school = state.school.get();
  if (school === null) return;
  state.parent.loader.load(async (run, client) => {
    toastOnAccountErr(await run(client.withAuth("admin.RemoveUserFromSchool", { school_id: school.id }, userId)));
    takeSchool(state, toastOnAccountErr(await run(client.withAuth("admin.GetAdminSchoolAccount", { school_id: state.schoolId }))));
  });
}
