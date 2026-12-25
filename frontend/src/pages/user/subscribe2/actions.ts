// Creating the subscription (frontend/apps/crates/entry/user/src/subscribe2/actions.rs).
// Cases: subscribe2.test.tsx.
import { api } from "../../../lib/api";
import { getSchoolId, setUser } from "../../../lib/auth";
import { goToUrl, routeToString } from "../../../lib/routes";
import { toastOnErr } from "../../../ui/toasts/toasts";
import { toastOnBillingErr } from "../../../ui/payment-toasts/payment-toasts";
import { ROUTE_PLAN_TYPE_TO_PLAN_TYPE } from "../../../lib/billing";
import type { Subscribe2PageProps } from "./subscribe2";

/**
 * Subscribes, reads the profile again (it has a plan now) and goes to the school's page set-up or the welcome page. An
 * error leaves the empty page with its toast.
 * Legacy behavior: the redirect_status of Stripe is not looked at (subscribe2/actions.rs:25-31, PB-Q-user-account-49).
 */
export async function subscribe({ planType, params, promo }: Subscribe2PageProps): Promise<void> {
  const subscription = toastOnBillingErr(
    await api.withAuth(
      "billing.CreateSubscription",
      {},
      { setup_intent_id: params?.setup_intent ?? null, plan_type: ROUTE_PLAN_TYPE_TO_PLAN_TYPE[planType], promotion_code: promo },
    ),
  );
  if (!subscription.ok) return;
  const profile = toastOnErr(await api.withAuth("user.profile.Get", {}));
  if (!profile.ok) return;
  setUser(profile.value);
  goToUrl(routeToString({ User: getSchoolId() === null ? { Welcome: { subscribed: true } } : "SchoolEnd" }));
}
