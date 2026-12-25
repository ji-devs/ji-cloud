// One row of the users table: the texts of its cells and what an admin can change
// (frontend/apps/crates/entry/admin/src/users/editable_user.rs).
//
// Consumers: users/state, the cells of the table. Cases: editable-user.test.ts.
import type { AccountId, PlanTier, PlanType, SchoolId, UserBadge, UserId, UserLoginType, UserResponse } from "../../../contract/index";
import { f32Text } from "../../../lib/f32-text";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { planName } from "../../../ui/payment-toasts/plan-names";

const STR_DUE = ", Due: ";
const STR_TRIAL = " (Trial)";
const STR_ADMIN = "Admin";
const STR_USER = "User";
const STR_NO_LOGIN = "-";

export interface EditableUser {
  readonly id: UserId;
  readonly username: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly email: Mutable<string>;
  readonly loginType: UserLoginType;
  readonly signupDate: string;
  readonly city: string;
  readonly state: string;
  readonly country: string;
  readonly language: string;
  readonly organization: string;
  readonly badge: Mutable<UserBadge | null>;
  readonly subscription: string;
  /** Only of an active subscription. */
  readonly planType: PlanType | null;
  readonly currentPeriodEnd: string;
  readonly schoolId: SchoolId | null;
  readonly accountId: AccountId | null;
  readonly schoolAccount: string;
  readonly tierOverride: PlanTier | null;
  readonly classMate: Mutable<boolean>;
  readonly blocked: Mutable<boolean>;
  readonly flagged: boolean;
  readonly lastLogin: string;
}

/** Cents as an f32 in whole units (editable_user.rs:47). */
const dueText = (cents: number): string => f32Text(Math.fround(Math.fround(cents) / 100));

/**
 * Legacy behavior: a plan without a status is "Plan ()", and the amount has no currency and no fixed number of decimals
 * (frontend/apps/crates/entry/admin/src/users/editable_user.rs:37-61, PB-Q-admin-people-20).
 */
function subscriptionText(user: UserResponse): string {
  if (user.planType == null) return "";
  const due = user.amountDueInCents ?? 0;
  return `${planName(user.planType)} (${user.subscriptionStatus ?? ""}${due > 0 ? `${STR_DUE}${dueText(due)}` : ""})`;
}

const utcMinute = (date: string): string => new Date(date).toISOString().slice(0, 16).replace("T", " ");

const utcDay = (date: string): string => utcMinute(date).slice(0, 10);

export function userResponseToEditableUser(user: UserResponse): EditableUser {
  return {
    id: user.id,
    username: user.username,
    firstName: user.givenName,
    lastName: user.familyName,
    email: createMutable(user.email),
    loginType: user.loginType,
    signupDate: user.createdAt,
    city: user.city ?? "",
    state: user.state ?? "",
    country: user.country ?? "",
    language: user.language,
    organization: user.organization ?? "",
    badge: createMutable(user.badge ?? null),
    subscription: subscriptionText(user),
    // Legacy behavior: only an active plan can be upgraded, not a canceled one that still runs
    // (frontend/apps/crates/entry/admin/src/users/editable_user.rs:91-94, PB-Q-admin-people-19).
    planType: user.subscriptionStatus === "Active" ? user.planType : null,
    currentPeriodEnd: user.currentPeriodEnd == null ? "" : `${utcDay(user.currentPeriodEnd)}${user.isTrial === true ? STR_TRIAL : ""}`,
    schoolId: user.schoolId ?? null,
    accountId: user.accountId ?? null,
    // Legacy behavior: a school without a name is an empty link (editable_user.rs:63-74, PB-Q-admin-people-21).
    schoolAccount: user.schoolName == null ? "" : `${user.schoolName} (${user.isAdmin === true ? STR_ADMIN : STR_USER})`,
    tierOverride: user.tierOverride ?? null,
    classMate: createMutable(user.classMate),
    blocked: createMutable(user.blocked),
    flagged: user.flagged,
    lastLogin: user.lastLogin == null ? STR_NO_LOGIN : utcMinute(user.lastLogin),
  };
}
