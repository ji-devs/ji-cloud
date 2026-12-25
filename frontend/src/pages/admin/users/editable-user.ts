// One row of the users table: the texts of its cells and what an admin can change.
//
// Consumers: users/state, the cells of the table. Cases: editable-user.test.ts.
import type { AccountId, PlanTier, PlanType, SchoolId, UserBadge, UserId, UserLoginType, UserResponse } from "../../../contract/index";
import { createMutable, type Mutable } from "../../../lib/mutable";
import { planName } from "../../../ui/payment-toasts/plan-names";

const STR_DUE = "Due: $";
const STR_TRIAL = " (Trial)";
const STR_ADMIN = "Admin";
const STR_USER = "User";
const STR_NO_LOGIN = "-";
const STR_NO_NAME = "School without a name";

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
  readonly planType: PlanType | null;
  /** Only an active subscription can be upgraded. */
  readonly isPlanActive: boolean;
  readonly currentPeriodEnd: string;
  readonly schoolId: SchoolId | null;
  readonly accountId: AccountId | null;
  readonly schoolAccount: string;
  readonly tierOverride: PlanTier | null;
  readonly classMate: Mutable<boolean>;
  readonly blocked: Mutable<boolean>;
  readonly flagged: Mutable<boolean>;
  readonly lastLogin: string;
}

function subscriptionText(user: UserResponse): string {
  if (user.planType == null) return "";
  const due = user.amountDueInCents ?? 0;
  const status = `${user.subscriptionStatus ?? ""}${due > 0 ? `${user.subscriptionStatus == null ? "" : ", "}${STR_DUE}${(due / 100).toFixed(2)}` : ""}`;
  return `${planName(user.planType)}${status === "" ? "" : ` (${status})`}`;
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
    badge: createMutable(user.badge === "noBadge" ? null : (user.badge ?? null)),
    subscription: subscriptionText(user),
    planType: user.planType,
    isPlanActive: user.subscriptionStatus === "Active",
    currentPeriodEnd: user.currentPeriodEnd == null ? "" : `${utcDay(user.currentPeriodEnd)}${user.isTrial === true ? STR_TRIAL : ""}`,
    schoolId: user.schoolId ?? null,
    accountId: user.accountId ?? null,
    schoolAccount: user.schoolId == null && user.schoolName == null ? "" : `${user.schoolName || STR_NO_NAME} (${user.isAdmin === true ? STR_ADMIN : STR_USER})`,
    tierOverride: user.tierOverride ?? null,
    classMate: createMutable(user.classMate),
    blocked: createMutable(user.blocked),
    flagged: createMutable(user.flagged),
    lastLogin: user.lastLogin == null ? STR_NO_LOGIN : utcMinute(user.lastLogin),
  };
}
