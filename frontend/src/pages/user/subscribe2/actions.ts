// Creating the subscription (frontend/apps/crates/entry/user/src/subscribe2/actions.rs).
// Cases: subscribe2.test.tsx.
import { api } from "../../../lib/api";
import { getSchoolId, setUser } from "../../../lib/auth";
import { goToUrl, routeToString } from "../../../lib/routes";
import { error, toastOnErr } from "../../../ui/toasts/toasts";
import { toastOnBillingErr } from "../../../ui/payment-toasts/payment-toasts";
import { ROUTE_PLAN_TYPE_TO_PLAN_TYPE } from "../../../lib/billing";
import type { Subscribe2PageProps } from "./subscribe2";

const STR_NOT_ACCEPTED = "Your payment method was not accepted. Please try again.";

/**
 * Subscribes, reads the profile again (it has a plan now) and goes to the school's page set-up or the welcome page. When
 * Stripe did not accept the payment method, or the subscription is refused, the payment form comes back with the reason.
 */
export async function subscribe({ planType, params, promo }: Subscribe2PageProps): Promise<void> {
  const backToForm = (): void => goToUrl(routeToString({ User: { Subscribe1: [planType, promo] } }));
  const status = params?.redirect_status ?? null;
  if (status !== null && status !== "Succeeded") {
    error(STR_NOT_ACCEPTED);
    backToForm();
    return;
  }
  const answer = await api.withAuth(
    "billing.CreateSubscription",
    {},
    { setup_intent_id: params?.setup_intent ?? null, plan_type: ROUTE_PLAN_TYPE_TO_PLAN_TYPE[planType], promotion_code: promo },
  );
  // The page was loaded again: the first visit has subscribed.
  const isSubscribed = answer.ok || (answer.error.kind === "Response" && answer.error.error === "SubscriptionExists");
  if (!isSubscribed) {
    toastOnBillingErr(answer);
    backToForm();
    return;
  }
  const profile = toastOnErr(await api.withAuth("user.profile.Get", {}));
  if (!profile.ok) return;
  setUser(profile.value);
  goToUrl(routeToString({ User: getSchoolId() === null ? { Welcome: { subscribed: true } } : "SchoolEnd" }));
}
