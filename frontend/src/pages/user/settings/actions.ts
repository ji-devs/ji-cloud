// What the settings page loads and saves (frontend/apps/crates/entry/user/src/settings/actions.rs).
// Cases: settings.test.tsx.
import type { Client, PlanType } from "../../../contract/index";
import { api } from "../../../lib/api";
import type { LoaderTask, Run } from "../../../lib/async-loader";
import { getUser, setUser } from "../../../lib/auth";
import { handleCrash, panic, unwrapOkJi } from "../../../lib/crash";
import { notice, success } from "../../../ui/toasts/toasts";
import { toastOnAccountErr, toastOnBillingErr } from "../../../ui/payment-toasts/payment-toasts";
import { fillFromUser, planInfoOf, toUpdate, type PlanInfo, type SettingsState } from "./state";

const STR_PLAN_UPDATED = "Plan updated successfully!";
const STR_PAUSED = "Subscription paused";
const STR_RESUMED = "Subscription resumed";

const SENT_SHOWS_MS = 5000;

/** The message of todo!(), which stands where a save fails. */
const NOT_IMPLEMENTED = "not yet implemented";

/** A task that goes on when the page is gone. */
function load(state: SettingsState, task: LoaderTask): void {
  state.endsWithPage.set(false);
  state.loader.load(task);
}

/** The three requests go out together; the page fills in as each is answered. */
export function loadInitialData(state: SettingsState): void {
  load(state, async (run, client) => {
    const loadProfile = async (): Promise<void> => {
      fillFromUser(state.user, unwrapOkJi(await run(client.withAuth("user.profile.Get", {}))));
    };
    // Legacy behavior: a failure is silent and leaves the pills and the lists empty (settings/actions.rs:112-115,
    // PB-Q-user-account-16).
    const loadMetadata = async (): Promise<void> => {
      const metadata = await run(client.withAuth("meta.Get", {}));
      if (metadata.ok) state.metadata.set(metadata.value);
    };
    const loadAccount = async (): Promise<void> => {
      const plan = await fetchPlanInfo(run, client);
      if (plan !== undefined) state.planInfo.set(plan);
    };
    await Promise.all([loadProfile(), loadMetadata(), loadAccount()]);
  });
}

/**
 * The first half of load_account; undefined for a user without an account.
 * Legacy behavior: a failure is a toast and a crash (settings/actions.rs:72-79, PB-Q-user-account-15).
 */
async function fetchPlanInfo(run: Run, client: Client): Promise<PlanInfo | null | undefined> {
  const summary = getUser()?.account_summary;
  if (summary == null) return undefined;
  if (summary.school_id !== null) {
    const school = unwrapOkJi(toastOnAccountErr(await run(client.withAuth("account.GetSchoolAccount", { school_id: summary.school_id }))));
    return planInfoOf(school.account, "school");
  }
  const individual = unwrapOkJi(toastOnAccountErr(await run(client.withAuth("account.GetIndividualAccount", {}))));
  return planInfoOf(individual.account, "individual");
}

/** Legacy behavior: a failed save is a crash (settings/actions.rs:237-239, PB-Q-user-account-05). */
export function saveProfile(state: SettingsState): void {
  load(state, async (run, client) => {
    const sent = toUpdate(state.user);
    const answer = await run(client.withAuth("user.profile.Patch", {}, sent));
    if (!answer.ok) panic(NOT_IMPLEMENTED);
    // The header shows the name and the picture.
    const user = getUser();
    if (user !== null) setUser({ ...user, given_name: sent.given_name ?? user.given_name, family_name: sent.family_name ?? user.family_name, profile_image: sent.profile_image ?? null });
  });
}

/** Legacy behavior: a failure is a crash and the button stays disabled (settings/actions.rs:51-53, PB-Q-user-account-06). */
export function sendResetPassword(state: SettingsState): void {
  state.resetPasswordStatus.set("loading");
  const send = async (): Promise<void> => {
    const answer = await api.noAuth("user.ResetPassword", {}, { email: state.user.email.get() });
    if (!answer.ok) panic(NOT_IMPLEMENTED);
    state.resetPasswordStatus.set("sent");
    setTimeout(() => state.resetPasswordStatus.set("ready"), SENT_SHOWS_MS);
  };
  void send().then(undefined, handleCrash);
}

/** The task holds nothing of the page, so it stops when the page is left. */
export function switchToBasicAuth(state: SettingsState): void {
  state.endsWithPage.set(true);
  state.loader.load(async (run, client) => {
    const answer = await run(client.withAuth("user.SwitchToBasicAuth", {}));
    if (!answer.ok) panic(NOT_IMPLEMENTED);
  });
}

/** Asked for once a plan shows, and again with every new plan until there is a link. Only a customer of Stripe has one. */
export function loadPortalLink(state: SettingsState): void {
  if (state.portalLink.get() !== null || state.planInfo.get()?.isStripeCustomer !== true) return;
  load(state, async (run, client) => {
    const link = toastOnBillingErr(await run(client.withAuth("billing.CreateCustomerPortalLink", {})));
    if (link.ok) state.portalLink.set(link.value);
  });
}

export function changeTo(state: SettingsState, planType: PlanType): void {
  load(state, async (run, client) => {
    const answer = toastOnBillingErr(await run(client.withAuth("billing.UpgradeSubscriptionPlan", {}, { plan_type: planType })));
    if (!answer.ok) return;
    const plan = await fetchPlanInfo(run, client);
    // One step: the new plan asks for the portal link, which cancels this task.
    if (plan !== undefined) state.planInfo.set(plan);
    success(STR_PLAN_UPDATED);
    const user = getUser();
    if (user?.account_summary?.plan_type == null) return;
    setUser({ ...user, account_summary: { ...user.account_summary, plan_type: planType } });
  });
}

export function setPaused(state: SettingsState, paused: boolean): void {
  load(state, async (run, client) => {
    const answer = toastOnBillingErr(await run(client.withAuth("billing.UpdateSubscriptionPaused", {}, { paused })));
    if (!answer.ok) return;
    // One step with the notice: the new plan can ask for the portal link, which cancels this task.
    state.planInfo.update((plan) => (plan === null ? null : { ...plan, status: paused ? "Paused" : "Active" }));
    notice(paused ? STR_PAUSED : STR_RESUMED);
  });
}
