// The payment form of the first subscribe step (frontend/apps/crates/entry/user/src/subscribe1/stripe.rs).
//
// Consumers: subscribe1/actions. Cases: subscribe1.test.tsx.
import type { Result } from "../../../contract/index";
import { rethrowIfCrash } from "../../../lib/crash";
import type { RemoteTarget } from "../../../lib/env";
import type { Run } from "../../../lib/async-loader";
import { loadStripe, type StripeElements, type StripeJs } from "./stripe-js";

const STR_NOT_CONFIRMED = "Your payment method could not be saved. Please try again.";

/** External contract: the publishable keys of Ji's Stripe account. */
export function publishableKey(target: RemoteTarget): string {
  return target === "release" ? "pk_live_lJqRutp8QHyjasfedIVi3GrE" : "pk_test_cSUzMZSsUmmgzHRXPNEq5YOm";
}

export interface Stripe {
  readonly js: StripeJs;
  readonly elements: StripeElements;
}

async function settled<T>(promise: Promise<T>): Promise<Result<T, unknown>> {
  try {
    return { ok: true, value: await promise };
  } catch (error) {
    rethrowIfCrash(error);
    return { ok: false, error };
  }
}

/** Loads Stripe.js and puts its payment form into the element; undefined when it cannot be loaded, as with an ad blocker. */
export async function createStripe(run: Run, target: RemoteTarget, element: HTMLElement, clientSecret: string): Promise<Stripe | undefined> {
  const loaded = await run(settled(loadStripe(publishableKey(target))));
  if (!loaded.ok) return undefined;
  const js = loaded.value;
  const elements = js.elements({ clientSecret, appearance: { theme: "flat" } });
  elements.create("payment", { layout: { type: "tabs", defaultCollapsed: false } }).mount(element);
  return { js, elements };
}

/**
 * Stripe takes the page to the return URL when the set-up is confirmed; else this gives the reason to show. What is
 * wrong with a field is undefined: Stripe's form tells about it.
 */
export async function confirmSetup(run: Run, stripe: Stripe, returnUrl: string): Promise<string | undefined> {
  const answer = await run(settled(stripe.js.confirmSetup({ elements: stripe.elements, confirmParams: { return_url: returnUrl } })));
  if (!answer.ok) return STR_NOT_CONFIRMED;
  const refusal = answer.value.error;
  if (refusal === undefined || refusal.type === "validation_error") return undefined;
  return refusal.message ?? STR_NOT_CONFIRMED;
}
