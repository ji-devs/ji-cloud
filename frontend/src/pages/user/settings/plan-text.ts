// The texts of the settings' plan section (frontend/apps/crates/entry/user/src/settings/dom/plan_info.rs).
// Cases: plan-text.test.ts.
import { rustNumberDisplay, type BillingInterval, type PaymentMethodType, type PaymentNetwork, type PlanType, type SubscriptionStatus } from "../../../contract/index";
import { planOf } from "../plans";
import type { PlanInfo } from "./state";

const STR_EXPIRED_ON = "Expired on";
const STR_TRIAL_ENDS_ON = "Trial ends on";
const STR_RENEWS_ON = "Renews on";
const STR_EXPIRES_ON = "Expires on";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/**
 * Legacy behavior: the date is the one in UTC, and a day below 10 has a second space before it (plan_info.rs:21,
 * PB-Q-user-account-20).
 */
export function planDate(iso: string): string {
  const date = new Date(iso);
  return `${MONTHS[date.getUTCMonth()] ?? ""} ${String(date.getUTCDate()).padStart(2)}, ${date.getUTCFullYear()}`;
}

/** SubscriptionStatus::is_valid */
export const isValidStatus = (status: SubscriptionStatus): boolean => status === "Active" || status === "Canceled";

/** A paused plan reads as expired (plan_info.rs:92-93). */
export function renewalLabel(plan: PlanInfo): string {
  if (plan.isTrial) return STR_TRIAL_ENDS_ON;
  if (!isValidStatus(plan.status)) return STR_EXPIRED_ON;
  return plan.autoRenew ? STR_RENEWS_ON : STR_EXPIRES_ON;
}

/**
 * price_string. Legacy behavior: the percentage is the bare product, so 0.07 reads 7.000000000000001%, and a coupon
 * without one 0% (plan_info.rs:449-453, PB-Q-user-account-18); the amount has no thousands separator, which the confirm
 * dialogs have (PB-Q-user-account-19).
 */
export function priceString({ price, coupon }: PlanInfo, interval: BillingInterval): string {
  const percent = coupon?.coupon_percent;
  const cents = percent == null ? price : Math.trunc(price - price * percent);
  const until = coupon?.coupon_to == null ? "" : ` until ${planDate(coupon.coupon_to)}`;
  const discount = coupon === null ? "" : ` (${rustNumberDisplay((percent ?? 0) * 100)}% off with ${coupon.coupon_name}${until})`;
  return `$${(cents / 100).toFixed(2)} per ${intervalWord(interval)}${discount}`;
}

/** discounted_price: what a plan would cost with the coupon of the plan now. */
export function discountedPrice(planType: PlanType, plan: PlanInfo): string {
  const cents = Math.trunc(planOf(planType).price * (1 - (plan.coupon?.coupon_percent ?? 0)));
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "usd" }).format(cents / 100);
}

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
