// The requests for one school.
//
// Consumers: school-details, members. Cases: ../schools.test.tsx.
import type { Client, UserId } from "../../../../contract/index";
import { trim } from "../../../../lib/trim";
import { toastOnAccountErr } from "../../../../ui/payment-toasts/payment-toasts";
import { error, success, toastOnErr } from "../../../../ui/toasts/toasts";
import { navigateTo } from "../actions";
import { adminSchoolToEditableAdminSchool, editableAdminSchoolToRequest, savedSchool, type SchoolDetailsState } from "./state";

const STR_NO_NAME = "Give the school a name first";
const STR_NO_EMAIL = "Give the school a contact email first";
const STR_SAVED = "School saved";
const STR_REMOVED = "Member removed";
const STR_NO_ADDRESSES = "Type the email addresses of the users first";

export function loadSchool(state: SchoolDetailsState): void {
  state.problem.set(null);
  state.loader.load(async (run, client) => {
    const { result, status } = await run(client.withAuthStatus("admin.GetAdminSchoolAccount", { school_id: state.schoolId }));
    if (!result.ok) {
      state.problem.set(status === 404 ? "NotFound" : "Failed");
      return;
    }
    state.account.set(result.value.account);
    state.users.set(result.value.users);
    state.school.set(adminSchoolToEditableAdminSchool(result.value.school));
  });
}

/** Only the members: what was typed in the form stays. */
async function reloadMembers(state: SchoolDetailsState, client: Client): Promise<void> {
  const answer = toastOnAccountErr(await client.withAuth("admin.GetAdminSchoolAccount", { school_id: state.schoolId }));
  if (answer.ok) state.users.set(answer.value.users);
}

export function inviteSchoolUsers(state: SchoolDetailsState): void {
  const addresses = new Set(state.addresses.get().split("\n").map(trim).filter((address) => address !== ""));
  if (addresses.size === 0) {
    error(STR_NO_ADDRESSES);
    return;
  }
  state.tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("admin.InviteUsers", {}, { school_id: state.schoolId, data: [...addresses].join("\n") }));
    if (!answer.ok) return;
    state.addresses.set("");
    state.currentAction.set({ failures: answer.value.failures });
    await reloadMembers(state, client);
  });
}

export function setVerified(state: SchoolDetailsState, verified: boolean): void {
  state.tasks.run(async (client) => {
    if (toastOnErr(await client.withAuth("admin.VerifySchool", {}, { school_id: state.schoolId, verified })).ok) navigateTo(null);
  });
}

export function saveSchool(state: SchoolDetailsState): void {
  const school = state.school.get();
  if (school === null) return;
  if (school.schoolName.get() === "" || school.email.get() === "") {
    error(school.schoolName.get() === "" ? STR_NO_NAME : STR_NO_EMAIL);
    return;
  }
  state.tasks.run(async (client) => {
    const answer = await client.withAuth("account.UpdateSchoolAccount", { school_id: school.id }, editableAdminSchoolToRequest(school));
    if (!toastOnAccountErr(answer).ok) return;
    success(STR_SAVED);
    state.school.set(savedSchool(school));
    navigateTo(null);
  });
}

export function removeUserFromSchool(state: SchoolDetailsState, userId: UserId): void {
  state.tasks.run(async (client) => {
    if (toastOnAccountErr(await client.withAuth("admin.RemoveUserFromSchool", { school_id: state.schoolId }, userId)).ok) success(STR_REMOVED);
    await reloadMembers(state, client);
  });
}
