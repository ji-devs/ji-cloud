// The search and what an admin can do to one user (frontend/apps/crates/entry/admin/src/users/table/actions.rs).
//
// Consumers: users-table and its cells. Cases: ../users.test.tsx.
import type { PlanTier, PlanType } from "../../../../contract/index";
import { unwrapOkJi } from "../../../../lib/crash";
import { saveCsrfToken } from "../../../../lib/storage";
import { toastOnAccountErr, toastOnBillingErr } from "../../../../ui/payment-toasts/payment-toasts";
import { success, toastOnErr } from "../../../../ui/toasts/toasts";
import { loadUsers } from "../actions";
import type { EditableUser } from "../editable-user";
import type { UsersTableState } from "./state";

const STR_PLAN_UPGRADED = "Plan upgraded";
const STR_TIER_OVERRIDDEN = "Tier overridden";
const STR_CLASS_MATE_ON = "ClassMate turned on";
const STR_CLASS_MATE_OFF = "ClassMate turned off";
const STR_SWITCHED = "User switched to password login";
const STR_RESET_SENT = "Password reset email sent";

/**
 * Legacy behavior: spaces are a search too, and an empty search goes back to the whole list but keeps the last text, which
 * comes back after an account is cleared (users/table/actions.rs:27-43, PB-Q-admin-people-09, PB-Q-admin-people-10).
 */
export function searchUsers(state: UsersTableState, query: string): void {
  if (query === "") state.users.fetchMode.set("Browse");
  else {
    state.searchQuery.set(query);
    state.users.fetchMode.set({ search: query });
  }
  state.users.activePage.set(0);
  state.loader.load((run, client) => loadUsers(state.users, run, client));
}

/**
 * Legacy behavior: the badge, the email as typed so far and the block always go together, and a failure is a crash
 * (users/table/actions.rs:45-60, PB-Q-admin-people-04, PB-Q-admin-people-06).
 */
export function saveAdminData(state: UsersTableState, user: EditableUser): void {
  state.loader.load(async (run, client) => {
    const request = { badge: user.badge.get(), email: user.email.get(), blocked: user.blocked.get() };
    unwrapOkJi(await run(client.withAuth("user.profile.PatchProfileAdminData", { user_id: user.id }, request)));
  });
}

export function upgradePlan(state: UsersTableState, user: EditableUser, planType: PlanType): void {
  state.loader.load(async (run, client) => {
    const request = { plan_type: planType, user_id: user.id };
    if (!toastOnBillingErr(await run(client.withAuth("billing.AdminUpgradeSubscriptionPlan", {}, request))).ok) return;
    await loadUsers(state.users, run, client);
    success(STR_PLAN_UPGRADED);
  });
}

/**
 * Legacy behavior: a failure is a crash, and the list is not read again (users/table/actions.rs:86-101,
 * PB-Q-admin-people-05, PB-Q-admin-people-23).
 */
export function setTierOverride(state: UsersTableState, user: EditableUser, tier: PlanTier | null): void {
  state.loader.load(async (run, client) => {
    unwrapOkJi(await run(client.withAuth("admin.SetAccountTierOverride", { user_id: user.id }, tier)));
    success(STR_TIER_OVERRIDDEN);
  });
}

export function setClassMate(state: UsersTableState, user: EditableUser, enabled: boolean): void {
  state.loader.load(async (run, client) => {
    const answer = toastOnErr(await run(client.withAuth("class.SetEarlyAccess", { user_id: user.id }, { enabled })));
    if (answer.ok) {
      user.classMate.set(enabled);
      success(enabled ? STR_CLASS_MATE_ON : STR_CLASS_MATE_OFF);
    }
    // Puts the check box back.
    else user.classMate.set(!enabled);
  });
}

/** Legacy behavior: the list is read again after a failure too, and nothing says that it worked (users/table/actions.rs:126-138, PB-Q-admin-people-25). */
export function deleteUserAccount(state: UsersTableState, user: EditableUser): void {
  state.loader.load(async (run, client) => {
    toastOnAccountErr(await run(client.withAuth("admin.DeleteUserAccount", { user_id: user.id })));
    searchUsers(state, state.searchQuery.get());
  });
}

export function impersonate(state: UsersTableState, user: EditableUser): void {
  state.loader.load(async (run, client) => {
    const answer = toastOnErr(await run(client.withAuth("admin.Impersonate", { user_id: user.id })));
    if (!answer.ok) return;
    saveCsrfToken(answer.value.csrf);
    window.location.assign("/");
  });
}

export function switchToBasicAuth(state: UsersTableState, user: EditableUser): void {
  state.loader.load(async (run, client) => {
    if (!toastOnErr(await run(client.withAuth("admin.AdminSwitchToBasicAuth", { user_id: user.id }))).ok) return;
    success(STR_SWITCHED);
    searchUsers(state, state.searchQuery.get());
  });
}

export function sendPasswordReset(state: UsersTableState, user: EditableUser): void {
  state.loader.load(async (run, client) => {
    if (toastOnErr(await run(client.withAuth("admin.AdminSendPasswordReset", { user_id: user.id }))).ok) success(STR_RESET_SENT);
  });
}
