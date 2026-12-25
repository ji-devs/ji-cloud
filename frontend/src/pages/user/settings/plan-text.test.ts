import { expect, it } from "vitest";
import { discountedPrice, paymentMethodLook, planDate, priceString, renewalLabel } from "./plan-text";
import type { PlanInfo } from "./state";

const PLAN: PlanInfo = {
  owner: "individual",
  status: "Active",
  autoRenew: true,
  isTrial: false,
  paymentMethodType: null,
  price: 1799,
  coupon: null,
  currentPeriodEnd: "2026-03-05T10:00:00Z",
  isStripeCustomer: true,
};
const coupon = (percent?: number, to?: string): PlanInfo["coupon"] => ({
  coupon_name: "SPRING",
  coupon_from: "2026-01-01T00:00:00Z",
  ...(percent === undefined ? {} : { coupon_percent: percent }),
  ...(to === undefined ? {} : { coupon_to: to }),
});

it("writes the date in UTC with a padded day", () => {
  expect(planDate("2026-03-05T23:30:00Z")).toBe("Mar  5, 2026");
  expect(planDate("2026-12-31T23:30:00Z")).toBe("Dec 31, 2026");
});

it("cuts a discount to whole cents and says what it is", () => {
  expect(priceString(PLAN, "Monthly")).toBe("$17.99 per month");
  expect(priceString({ ...PLAN, coupon: coupon(0.2, "2026-05-09T00:00:00Z") }, "Annually")).toBe("$14.39 per year (20% off with SPRING until May  9, 2026)");
  expect(priceString({ ...PLAN, coupon: coupon(0.07) }, "Monthly")).toBe("$16.73 per month (7.000000000000001% off with SPRING)");
  expect(priceString({ ...PLAN, coupon: coupon() }, "Monthly")).toBe("$17.99 per month (0% off with SPRING)");
});

it("gives the next price in dollars with the coupon off", () => {
  expect(discountedPrice("school-level1-annually", PLAN)).toBe("$1,250.00");
  expect(discountedPrice("individual-pro-monthly", { ...PLAN, coupon: coupon(0.2) })).toBe("$23.99");
});

it.each([
  [{ isTrial: true, status: "Paused" }, "Trial ends on"],
  [{ status: "Paused" }, "Expired on"],
  [{ status: "Expired" }, "Expired on"],
  [{}, "Renews on"],
  [{ autoRenew: false }, "Expires on"],
  [{ status: "Canceled", autoRenew: false }, "Expires on"],
] as const)("%o reads %s", (change, label) => {
  expect(renewalLabel({ ...PLAN, ...change })).toBe(label);
});

it("shows an icon, or a name where there is none", () => {
  const card = (payment_network: "visa" | "union-pay") => ({ Card: { last4: "4242", payment_network, exp_month: 1, exp_year: 2030 } });
  expect(paymentMethodLook(card("visa"))).toEqual({ icon: "payment-method/visa.svg" });
  expect(paymentMethodLook(card("union-pay"))).toEqual({ name: "UnionPay" });
  expect(paymentMethodLook("Link")).toEqual({ name: "Stripe Link" });
});
