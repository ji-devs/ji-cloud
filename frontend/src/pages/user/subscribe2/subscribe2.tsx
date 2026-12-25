// The second subscribe step, where Stripe sends the browser back to: an empty page that creates the subscription and goes
// on (frontend/apps/crates/entry/user/src/subscribe2).
//
// Consumers: pages/user/router.tsx. Cases: subscribe2.test.tsx.
import type { JSX } from "@solidjs/web";
import type { RoutePlanType, StripeRedirectParams } from "../../../contract/index";
import { subscribe } from "./actions";

export interface Subscribe2PageProps {
  /** All read once. */
  readonly planType: RoutePlanType;
  /** What Stripe added to the return URL. */
  readonly params: StripeRedirectParams | null;
  readonly promo: string | null;
}

export function Subscribe2Page(props: Subscribe2PageProps): JSX.Element {
  // Legacy behavior: every visit subscribes, also a reload or Back (subscribe2/dom.rs:13, PB-Q-user-account-50).
  void subscribe({ planType: props.planType, params: props.params, promo: props.promo });
  return <div data-component="Subscribe2" />;
}
