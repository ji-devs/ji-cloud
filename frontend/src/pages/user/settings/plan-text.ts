// The texts of the settings' plan section (frontend/apps/crates/entry/user/src/settings/dom/plan_info.rs).
// Cases: plan-text.test.ts.
import type { BillingInterval, PaymentMethodType, PaymentNetwork, PlanType, SubscriptionStatus } from "../../../contract/index";
import { planOf } from "../plans";
import type { PlanInfo } from "./state";

const STR_EXPIRED_ON = "Expired on";
const STR_TRIAL_ENDS_ON = "Trial ends on";
const STR_RENEWS_ON = "Renews on";
const STR_EXPIRES_ON = "Expires on";

/** In the visitor's time zone. */
export function planDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
}

const dollars = (cents: number): string => new Intl.NumberFormat("en-US", { style: "currency", currency: "usd" }).format(Math.round(cents) / 100);

/** SubscriptionStatus::is_valid */
export const isValidStatus = (status: SubscriptionStatus): boolean => status === "Active" || status === "Canceled";

/** A paused plan reads as expired (plan_info.rs:92-93). */
export function renewalLabel(plan: PlanInfo): string {
  if (plan.isTrial) return STR_TRIAL_ENDS_ON;
  if (!isValidStatus(plan.status)) return STR_EXPIRED_ON;
  return plan.autoRenew ? STR_RENEWS_ON : STR_EXPIRES_ON;
}

/** What is paid, and the coupon that lowers it. */
export function priceString({ price, coupon }: PlanInfo, interval: BillingInterval): string {
  const percent = coupon?.coupon_percent ?? 0;
  const until = coupon?.coupon_to == null ? "" : ` until ${planDate(coupon.coupon_to)}`;
  // At most two decimals.
  const off = percent === 0 ? "" : `${Math.round(percent * 10_000) / 100}% off `;
  const discount = coupon === null ? "" : ` (${off}with ${coupon.coupon_name}${until})`;
  return `${dollars(price * (1 - percent))} per ${intervalWord(interval)}${discount}`;
}

/** discounted_price: what a plan would cost with the coupon of the plan now. */
export const discountedPrice = (planType: PlanType, plan: PlanInfo): string => dollars(planOf(planType).price * (1 - (plan.coupon?.coupon_percent ?? 0)));

export const intervalWord = (interval: BillingInterval): string => (interval === "Monthly" ? "month" : "year");

const NETWORKS: Readonly<Record<PaymentNetwork, { readonly icon: string } | { readonly name: string }>> = {
  visa: { icon: "payment-method/visa.svg" },
  mastercard: { icon: "payment-method/mastercard.svg" },
  discover: { icon: "payment-method/discover.svg" },
  "j-c-b": { icon: "payment-method/jcb.svg" },
  "american-express": { icon: "payment-method/american-express.svg" },
  "union-pay": { name: "UnionPay" },
  "diners-club": { name: "Diners Club" },
  unknown: { name: "Unknown" },
};

/** The icon or, without one, the name of a payment method. */
export function paymentMethodLook(method: PaymentMethodType): { readonly icon: string } | { readonly name: string } {
  if (typeof method === "object") return NETWORKS[method.Card.payment_network];
  switch (method) {
    case "ApplePay":
      return { icon: "payment-method/apple-pay.svg" };
    case "GooglePay":
      return { icon: "payment-method/google-pay.svg" };
    case "Link":
      return { name: "Stripe Link" };
    case "Other":
      return { name: "Other" };
  }
}
