// The settings page's state (frontend/apps/crates/entry/user/src/settings/state.rs).
//
// The unused is_trial of the plan and the cancellation of a subscription have no counterpart: nothing shows or sends them
// (plan_info.rs:104-134, elements/src/entry/user/profile/landing.ts:425-433, PB-Q-user-account-12, -13).
import type {
  Account,
  AffiliationId,
  AgeRangeId,
  AppliedCoupon,
  ConnectedApp,
  ImageId,
  MetadataResponse,
  PatchProfileRequest,
  PaymentMethodType,
  SubjectId,
  SubscriptionStatus,
  UserProfile,
} from "../../../contract/index";
import { createAsyncLoader, type AsyncLoader } from "../../../lib/async-loader";
import { createMutable, type Mutable } from "../../../lib/mutable";

export interface PlanInfo {
  readonly owner: "individual" | "school";
  readonly status: SubscriptionStatus;
  readonly autoRenew: boolean;
  /** Of the free trial; an active trial cannot be paused. */
  readonly isTrial: boolean;
  readonly paymentMethodType: PaymentMethodType | null;
  /** In cents. */
  readonly price: number;
  readonly coupon: AppliedCoupon | null;
  readonly currentPeriodEnd: string;
  /** Plans that nobody pays for have no customer at Stripe. */
  readonly isStripeCustomer: boolean;
}

/** Null without a subscription, or for a member who may not see the school's account (the TryFrom of actions.rs). */
export function planInfoOf(account: Account | null, owner: PlanInfo["owner"]): PlanInfo | null {
  const subscription = account?.subscription;
  if (subscription == null) return null;
  return {
    owner,
    status: subscription.status,
    autoRenew: subscription.auto_renew,
    isTrial: subscription.is_trial,
    paymentMethodType: account?.payment_method?.payment_method_type ?? null,
    price: subscription.price,
    coupon: subscription.applied_coupon,
    currentPeriodEnd: subscription.current_period_end,
    isStripeCustomer: account?.stripe_customer_id !== undefined,
  };
}

export interface SettingsUser {
  readonly username: Mutable<string>;
  readonly email: Mutable<string>;
  readonly isOauth: Mutable<boolean>;
  readonly givenName: Mutable<string>;
  readonly familyName: Mutable<string>;
  readonly profileImage: Mutable<ImageId | null>;
  readonly languageApp: Mutable<string>;
  readonly languageEmails: Mutable<string>;
  readonly location: Mutable<unknown>;
  readonly organization: Mutable<string | null>;
  readonly subjects: Mutable<readonly SubjectId[]>;
  readonly ageRanges: Mutable<readonly AgeRangeId[]>;
  readonly affiliations: Mutable<readonly AffiliationId[]>;
  readonly persona: Mutable<readonly string[]>;
}

export type ActivePopup = "affiliations" | "subjects" | "ageRanges";
export type ResetPasswordStatus = "ready" | "loading" | "sent";

export interface SettingsState {
  readonly user: SettingsUser;
  readonly activePopup: Mutable<ActivePopup | null>;
  readonly resetPasswordStatus: Mutable<ResetPasswordStatus>;
  /** Whether the profile is there. Nothing can be changed before: a save sends all of it. */
  readonly profileStatus: Mutable<"loading" | "ready" | "failed">;
  /** What the page asks for when it opens. */
  readonly loader: AsyncLoader;
  /** The newest save holds every change, so it takes the place of the one before. */
  readonly saveLoader: AsyncLoader;
  /** Its own, so that neither a save nor the switch to a password ends the other. */
  readonly switchLoader: AsyncLoader;
  readonly planLoader: AsyncLoader;
  readonly portalLoader: AsyncLoader;
  readonly metadata: Mutable<MetadataResponse | null>;
  readonly planInfo: Mutable<PlanInfo | null>;
  readonly portalLink: Mutable<string | null>;
  /** The AI apps that have access to the account. */
  readonly apps: Mutable<readonly ConnectedApp[]>;
  readonly removeAppLoader: AsyncLoader;
}

export function createSettingsState(): SettingsState {
  return {
    user: {
      username: createMutable(""),
      email: createMutable(""),
      isOauth: createMutable(false),
      givenName: createMutable(""),
      familyName: createMutable(""),
      profileImage: createMutable<ImageId | null>(null),
      languageApp: createMutable(""),
      languageEmails: createMutable(""),
      location: createMutable<unknown>(null),
      organization: createMutable<string | null>(null),
      subjects: createMutable<readonly SubjectId[]>([]),
      ageRanges: createMutable<readonly AgeRangeId[]>([]),
      affiliations: createMutable<readonly AffiliationId[]>([]),
      persona: createMutable<readonly string[]>([]),
    },
    activePopup: createMutable<ActivePopup | null>(null),
    resetPasswordStatus: createMutable<ResetPasswordStatus>("ready"),
    profileStatus: createMutable<"loading" | "ready" | "failed">("loading"),
    loader: createAsyncLoader(),
    saveLoader: createAsyncLoader(),
    switchLoader: createAsyncLoader(),
    planLoader: createAsyncLoader(),
    portalLoader: createAsyncLoader(),
    metadata: createMutable<MetadataResponse | null>(null),
    planInfo: createMutable<PlanInfo | null>(null),
    portalLink: createMutable<string | null>(null),
    apps: createMutable<readonly ConnectedApp[]>([]),
    removeAppLoader: createAsyncLoader(),
  };
}

/** fill_from_user */
export function fillFromUser(user: SettingsUser, profile: UserProfile): void {
  user.username.set(profile.username);
  user.email.set(profile.email);
  user.isOauth.set(profile.is_oauth);
  user.givenName.set(profile.given_name);
  user.familyName.set(profile.family_name);
  user.profileImage.set(profile.profile_image);
  user.languageApp.set(profile.language_app);
  user.languageEmails.set(profile.language_emails);
  user.location.set(profile.location ?? null);
  user.organization.set(profile.organization ?? null);
  user.subjects.set(profile.subjects ?? []);
  user.ageRanges.set(profile.age_ranges ?? []);
  user.affiliations.set(profile.affiliations ?? []);
  user.persona.set(profile.persona ?? []);
}

/** to_update: every save sends all of these fields, in the order of the API's type. */
export function toUpdate(user: SettingsUser): PatchProfileRequest {
  return {
    given_name: user.givenName.get(),
    family_name: user.familyName.get(),
    profile_image: user.profileImage.get(),
    language_app: user.languageApp.get(),
    language_emails: user.languageEmails.get(),
    organization: user.organization.get(),
    persona: [...user.persona.get()],
    subjects: [...user.subjects.get()],
    age_ranges: [...user.ageRanges.get()],
    affiliations: [...user.affiliations.get()],
    location: user.location.get(),
  };
}
