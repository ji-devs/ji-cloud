// The payment form of the first subscribe step (frontend/apps/crates/entry/user/src/subscribe1/stripe.rs).
//
// Consumers: subscribe1/actions. Cases: subscribe1.test.tsx.
import type { Result } from "../../../contract/index";
import { expectOk, rethrowIfCrash } from "../../../lib/crash";
import type { RemoteTarget } from "../../../lib/env";
import type { Run } from "../../../lib/async-loader";
import { loadStripe, type StripeElements, type StripeJs } from "./stripe-js";

/** An async import without `catch`: its rejection is a plain panic (wasm-bindgen-backend 0.2.100 codegen.rs:1400). */
const STR_REJECTED = "unexpected exception";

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

/** Stripe::new: loads Stripe.js and puts its payment form into the element. */
export async function createStripe(run: Run, target: RemoteTarget, element: HTMLElement, clientSecret: string): Promise<Stripe> {
  const js = expectOk(await run(settled(loadStripe(publishableKey(target)))), STR_REJECTED);
  const elements = js.elements({ clientSecret, appearance: { theme: "flat" } });
  elements.create("payment", { layout: { type: "tabs", defaultCollapsed: false } }).mount(element);
  return { js, elements };
}

/**
 * Stripe::submit: Stripe takes the page to the return URL when the set-up is confirmed.
 * Legacy behavior: what confirmSetup answers, an error too, is dropped, so only Stripe's own form tells about it
 * (subscribe1/stripe.rs:85, PB-Q-user-account-45).
 */
export async function confirmSetup(run: Run, stripe: Stripe, returnUrl: string): Promise<void> {
  expectOk(await run(settled(stripe.js.confirmSetup({ elements: stripe.elements, confirmParams: { return_url: returnUrl } }))), STR_REJECTED);
}
