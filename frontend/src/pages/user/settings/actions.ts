// What the settings page loads and saves (frontend/apps/crates/entry/user/src/settings/actions.rs).
// Cases: settings.test.tsx.
import type { Client, ConnectedApp, PlanType } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { Run } from "../../../lib/async-loader";
import { getUser, setUser } from "../../../lib/auth";
import { handleCrash } from "../../../lib/crash";
import { error, notice, success } from "../../../ui/toasts/toasts";
import { toastOnAccountErr, toastOnBillingErr } from "../../../ui/payment-toasts/payment-toasts";
import { fillFromUser, planInfoOf, toUpdate, type PlanInfo, type SettingsState } from "./state";

const STR_PLAN_UPDATED = "Plan updated successfully!";
const STR_PAUSED = "Subscription paused";
const STR_RESUMED = "Subscription resumed";

const STR_NOT_SAVED = "We couldn’t save your changes. Please check your connection and try again.";
const STR_STILL_LOADING = "Your profile is still loading. Please try again in a moment.";
const STR_LISTS_FAILED = "The lists of ages, subjects and affiliations could not be loaded. Please reload the page.";
const STR_EMAIL_FAILED = "We couldn’t send the email. Please try again.";
const STR_NOT_REMOVED = "We couldn’t remove the app. Please try again.";
const STR_NOT_SWITCHED = "We couldn’t enable password login. Please try again.";

const SENT_SHOWS_MS = 5000;

/** The requests go out together; the page fills in as each is answered. */
export function loadInitialData(state: SettingsState): void {
  state.profileStatus.set("loading");
  state.loader.load(async (run, client) => {
    const loadProfile = async (): Promise<void> => {
      const profile = await run(client.withAuth("user.profile.Get", {}));
      if (profile.ok) fillFromUser(state.user, profile.value);
      state.profileStatus.set(profile.ok ? "ready" : "failed");
    };
    const loadMetadata = async (): Promise<void> => {
      const metadata = await run(client.withAuth("meta.Get", {}));
      if (metadata.ok) state.metadata.set(metadata.value);
      else error(STR_LISTS_FAILED);
    };
    const loadAccount = async (): Promise<void> => {
      const plan = await fetchPlanInfo(run, client);
      if (plan !== undefined) state.planInfo.set(plan);
    };
    // Most people have none, so a failure says nothing.
    const loadApps = async (): Promise<void> => {
      const answer = await run(client.withAuth("connected_app.List", {}));
      if (answer.ok) state.apps.set(answer.value.apps);
    };
    await Promise.all([loadProfile(), loadMetadata(), loadAccount(), loadApps()]);
  });
}

/** The first half of load_account; undefined for a user without an account, and after a failure, which is a toast. */
async function fetchPlanInfo(run: Run, client: Client): Promise<PlanInfo | null | undefined> {
  const summary = getUser()?.account_summary;
  if (summary == null) return undefined;
  if (summary.school_id !== null) {
    const school = toastOnAccountErr(await run(client.withAuth("account.GetSchoolAccount", { school_id: summary.school_id })));
    return school.ok ? planInfoOf(school.value.account, "school") : undefined;
  }
  const individual = toastOnAccountErr(await run(client.withAuth("account.GetIndividualAccount", {})));
  return individual.ok ? planInfoOf(individual.value.account, "individual") : undefined;
}

/** Goes on when the page is left. */
export function saveProfile(state: SettingsState): void {
  // It sends every field, so an unknown one would be erased.
  if (state.profileStatus.get() !== "ready") {
    error(STR_STILL_LOADING);
    return;
  }
  state.saveLoader.load(async (run, client) => {
    const sent = toUpdate(state.user);
    const answer = await run(client.withAuth("user.profile.Patch", {}, sent));
    if (!answer.ok) {
      error(STR_NOT_SAVED);
      return;
    }
    // The header shows the name and the picture.
    const user = getUser();
    if (user !== null) setUser({ ...user, given_name: sent.given_name ?? user.given_name, family_name: sent.family_name ?? user.family_name, profile_image: sent.profile_image ?? null });
  });
}

export function removeApp(state: SettingsState, { id }: ConnectedApp): void {
  if (state.removeAppLoader.isLoading()) return;
  state.removeAppLoader.load(async (run, client) => {
    const { result, status } = await run(client.withAuthStatus("connected_app.Delete", { connected_app_id: id }));
    // 404: it is gone already.
    if (result.ok || status === 404) state.apps.update((apps) => apps.filter((app) => app.id !== id));
    else error(STR_NOT_REMOVED);
  });
}

export function sendResetPassword(state: SettingsState): void {
  state.resetPasswordStatus.set("loading");
  const send = async (): Promise<void> => {
    const answer = await api.noAuth("user.ResetPassword", {}, { email: state.user.email.get() });
    if (!answer.ok) {
      error(STR_EMAIL_FAILED);
      state.resetPasswordStatus.set("ready");
      return;
    }
    state.resetPasswordStatus.set("sent");
    setTimeout(() => state.resetPasswordStatus.set("ready"), SENT_SHOWS_MS);
  };
  void send().then(undefined, handleCrash);
}

/** Ends the login by Google. The server sends the email to choose a password; onDone tells of it. */
export function switchToBasicAuth(state: SettingsState, onDone: () => void): void {
  if (state.switchLoader.isLoading()) return;
  state.switchLoader.load(async (run, client) => {
    const answer = await run(client.withAuth("user.SwitchToBasicAuth", {}));
    if (!answer.ok) {
      error(STR_NOT_SWITCHED);
      return;
    }
    state.user.isOauth.set(false);
    onDone();
  });
}

/** Asked for once a plan shows, and again with every new plan until there is a link. Only a customer of Stripe has one. */
export function loadPortalLink(state: SettingsState): void {
  if (state.portalLink.get() !== null || state.planInfo.get()?.isStripeCustomer !== true) return;
  state.portalLoader.load(async (run, client) => {
    const link = toastOnBillingErr(await run(client.withAuth("billing.CreateCustomerPortalLink", {})));
    if (link.ok) state.portalLink.set(link.value);
  });
}

export function changeTo(state: SettingsState, planType: PlanType): void {
  state.planLoader.load(async (run, client) => {
    const answer = toastOnBillingErr(await run(client.withAuth("billing.UpgradeSubscriptionPlan", {}, { plan_type: planType })));
    if (!answer.ok) return;
    const plan = await fetchPlanInfo(run, client);
    if (plan !== undefined) state.planInfo.set(plan);
    success(STR_PLAN_UPDATED);
    const user = getUser();
    if (user?.account_summary?.plan_type == null) return;
    setUser({ ...user, account_summary: { ...user.account_summary, plan_type: planType } });
  });
}

export function setPaused(state: SettingsState, paused: boolean): void {
  state.planLoader.load(async (run, client) => {
    const answer = toastOnBillingErr(await run(client.withAuth("billing.UpdateSubscriptionPaused", {}, { paused })));
    if (!answer.ok) return;
    state.planInfo.update((plan) => (plan === null ? null : { ...plan, status: paused ? "Paused" : "Active" }));
    notice(paused ? STR_PAUSED : STR_RESUMED);
  });
}
