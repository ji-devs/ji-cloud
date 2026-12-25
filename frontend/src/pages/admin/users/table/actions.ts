// What an admin can do to one user.
//
// Consumers: the cells of users-table. Cases: ../users.test.tsx.
import type { PatchProfileAdminDataRequest, PlanTier, PlanType } from "../../../../contract/index";
import { saveCsrfToken } from "../../../../lib/storage";
import { toastOnAccountErr, toastOnBillingErr } from "../../../../ui/payment-toasts/payment-toasts";
import { success, toastOnErr } from "../../../../ui/toasts/toasts";
import { loadUsers } from "../actions";
import type { EditableUser } from "../editable-user";
import type { UsersState } from "../state";

const STR_PLAN_UPGRADED = "Plan upgraded";
const STR_TIER_OVERRIDDEN = "Tier overridden";
const STR_CLASS_MATE_ON = "ClassMate turned on";
const STR_CLASS_MATE_OFF = "ClassMate turned off";
const STR_SWITCHED = "User switched to password login";
const STR_RESET_SENT = "Password reset email sent";
const STR_CLEARED = "Account cleared";

/** Saves one change; the row shows it once the server has it. `onEnd` says whether it worked. */
export function saveAdminData(state: UsersState, user: EditableUser, change: Partial<PatchProfileAdminDataRequest>, onEnd?: (isSaved: boolean) => void): void {
  state.tasks.run(async (client) => {
    // The server always writes the address, so the saved one goes with every other change.
    const request = { email: user.email.get(), ...change };
    const { ok } = toastOnErr(await client.withAuth("user.profile.PatchProfileAdminData", { user_id: user.id }, request));
    if (ok) {
      user.email.set(request.email);
      if (change.badge !== undefined) user.badge.set(change.badge);
      if (change.blocked !== undefined) user.blocked.set(change.blocked);
      // Whoever is let in again is no longer flagged either.
      if (change.blocked === false) user.flagged.set(false);
    }
    onEnd?.(ok);
  });
}

export function upgradePlan(state: UsersState, user: EditableUser, planType: PlanType, onFailed: () => void): void {
  state.tasks.run(async (client) => {
    if (!toastOnBillingErr(await client.withAuth("billing.AdminUpgradeSubscriptionPlan", {}, { plan_type: planType, user_id: user.id })).ok) {
      onFailed();
      return;
    }
    success(STR_PLAN_UPGRADED);
    loadUsers(state);
  });
}

export function setTierOverride(state: UsersState, user: EditableUser, tier: PlanTier | null, onFailed: () => void): void {
  state.tasks.run(async (client) => {
    if (!toastOnAccountErr(await client.withAuth("admin.SetAccountTierOverride", { user_id: user.id }, tier)).ok) {
      onFailed();
      return;
    }
    success(STR_TIER_OVERRIDDEN);
    loadUsers(state);
  });
}

export function setClassMate(state: UsersState, user: EditableUser, enabled: boolean): void {
  state.tasks.run(async (client) => {
    const { ok } = toastOnErr(await client.withAuth("class.SetEarlyAccess", { user_id: user.id }, { enabled }));
    if (ok) success(enabled ? STR_CLASS_MATE_ON : STR_CLASS_MATE_OFF);
    // After a failure it puts the check box back.
    user.classMate.set(ok ? enabled : !enabled);
  });
}

export function deleteUserAccount(state: UsersState, user: EditableUser): void {
  state.tasks.run(async (client) => {
    if (!toastOnAccountErr(await client.withAuth("admin.DeleteUserAccount", { user_id: user.id })).ok) return;
    success(STR_CLEARED);
    loadUsers(state);
  });
}

export function impersonate(state: UsersState, user: EditableUser): void {
  state.tasks.run(async (client) => {
    const answer = toastOnErr(await client.withAuth("admin.Impersonate", { user_id: user.id }));
    if (!answer.ok) return;
    saveCsrfToken(answer.value.csrf);
    window.location.assign("/");
  });
}

export function switchToBasicAuth(state: UsersState, user: EditableUser): void {
  state.tasks.run(async (client) => {
    if (!toastOnErr(await client.withAuth("admin.AdminSwitchToBasicAuth", { user_id: user.id })).ok) return;
    success(STR_SWITCHED);
    loadUsers(state);
  });
}

export function sendPasswordReset(state: UsersState, user: EditableUser): void {
  state.tasks.run(async (client) => {
    if (toastOnErr(await client.withAuth("admin.AdminSendPasswordReset", { user_id: user.id })).ok) success(STR_RESET_SENT);
  });
}
