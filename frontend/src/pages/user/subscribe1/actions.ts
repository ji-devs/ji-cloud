// What the first subscribe step sends (frontend/apps/crates/entry/user/src/subscribe1/actions.rs).
// Cases: subscribe1.test.tsx.
import type { Route } from "../../../contract/index";
import { createBrowserAuthEnv, getUserId, navigateToLogin } from "../../../lib/auth";
import { pagesUrl } from "../../../lib/env";
import { goTo, routeToString } from "../../../lib/routes";
import { SETTINGS } from "../../../lib/settings";
import { trim } from "../../../lib/trim";
import { toastOnBillingErr } from "../../../ui/payment-toasts/payment-toasts";
import { error } from "../../../ui/toasts/toasts";
import type { Subscribe1State } from "./state";
import { confirmSetup, createStripe } from "./stripe";

const STR_NO_STRIPE = "The payment form could not be loaded. Turn off any ad blocker for this page, then reload it.";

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
    const stripe = await createStripe(run, SETTINGS.remoteTarget, element, clientSecret);
    if (stripe === undefined) error(STR_NO_STRIPE);
    else state.stripe.set(stripe);
  });
}

/** Nothing before Stripe's form is there. */
export function submit(state: Subscribe1State): void {
  const stripe = state.stripe.get();
  if (stripe === null) return;
  state.loader.load(async (run) => {
    const returnUrl = `${pagesUrl(SETTINGS.remoteTarget)}${routeToString(subscribe2Route(state))}`;
    const refusal = await confirmSetup(run, stripe, returnUrl);
    if (refusal !== undefined) error(refusal);
  });
}

function subscribe2Route(state: Subscribe1State): Route {
  const promo = state.promo.get();
  return { User: { Subscribe2: [state.routePlanType, null, promo === null ? null : trim(promo)] } };
}

/** A school can subscribe without a payment method (PB-Q-user-account-48). */
export function addLater(state: Subscribe1State): void {
  goTo(subscribe2Route(state));
}
