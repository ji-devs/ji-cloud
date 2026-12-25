// What the first subscribe step sends (frontend/apps/crates/entry/user/src/subscribe1/actions.rs).
// Cases: subscribe1.test.tsx.
import { createBrowserAuthEnv, getUserId, navigateToLogin } from "../../../lib/auth";
import { unwrapJi } from "../../../lib/crash";
import { pagesUrl } from "../../../lib/env";
import { goTo, routeToString } from "../../../lib/routes";
import { SETTINGS } from "../../../lib/settings";
import { toastOnBillingErr } from "../../../ui/payment-toasts/payment-toasts";
import type { Subscribe1State } from "./state";
import { confirmSetup, createStripe } from "./stripe";

/** Asks for a setup intent, or signs in first and comes back here. */
export function startIntent(state: Subscribe1State): void {
  if (getUserId() === null) {
    navigateToLogin(createBrowserAuthEnv());
    return;
  }
  state.loader.load(async (run, client) => {
    const answer = toastOnBillingErr(await run(client.withAuth("billing.CreateSetupIntent", {}, { plan_type: state.planType })));
    if (answer.ok) state.clientSecret.set(answer.value);
  });
}

export function mountStripe(state: Subscribe1State, element: HTMLElement, clientSecret: string): void {
  state.loader.load(async (run) => {
    state.stripe.set(await createStripe(run, SETTINGS.remoteTarget, element, clientSecret));
  });
}

/**
 * Legacy behavior: the submit takes the loader that may still be setting Stripe up. A click that early cancels the
 * set-up and crashes on the missing form; nothing is sent (subscribe1/actions.rs:38-48, PB-Q-user-account-44).
 */
export function submit(state: Subscribe1State): void {
  state.loader.load(async (run) => {
    // Legacy behavior: the promo code goes into the URL as it was typed (utils/src/routes.rs:1028-1039, PB-Q-user-account-43).
    const returnUrl = `${pagesUrl(SETTINGS.remoteTarget)}${routeToString({ User: { Subscribe2: [state.routePlanType, null, state.promo.get()] } })}`;
    await confirmSetup(run, unwrapJi(state.stripe.get()), returnUrl);
  });
}

/** A school can subscribe without a payment method (PB-Q-user-account-48). */
export function addLater(state: Subscribe1State): void {
  goTo({ User: { Subscribe2: [state.routePlanType, null, state.promo.get()] } });
}
