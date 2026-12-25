// The prices of the plans and how they are written (shared/rust/src/domain/billing.rs:20-64,
// elements/src/entry/home/pricing/table.ts, frontend/apps/crates/entry/home/src/pricing/dom.rs).
//
// Consumers: the tables of the pricing page. Cases: prices.test.ts.
import type { RoutePlanType } from "../../../contract/index";
import { PLAN_PRICES, ROUTE_PLAN_TYPE_TO_PLAN_TYPE } from "../../../lib/billing";

export type Interval = "annually" | "monthly";

/** BillingInterval::display_name */
export const INTERVAL_NAME: Readonly<Record<Interval, string>> = { annually: "Annually", monthly: "Monthly" };

export interface PlanPrice {
  readonly plan: RoutePlanType;
  /** In cents. */
  readonly price: number;
}

const priced = (plan: RoutePlanType): PlanPrice => ({ plan, price: PLAN_PRICES[ROUTE_PLAN_TYPE_TO_PLAN_TYPE[plan]] });

export const BASIC: Readonly<Record<Interval, PlanPrice>> = {
  annually: priced("IndividualBasicAnnually"),
  monthly: priced("IndividualBasicMonthly"),
};
export const PRO: Readonly<Record<Interval, PlanPrice>> = {
  annually: priced("IndividualProAnnually"),
  monthly: priced("IndividualProMonthly"),
};

export interface SchoolLevel extends Readonly<Record<Interval, PlanPrice>> {
  /** For at most this many teachers. */
  readonly teachers: number;
}

export const SCHOOL_LEVELS = [
  { teachers: 5, annually: priced("SchoolLevel1Annually"), monthly: priced("SchoolLevel1Monthly") },
  { teachers: 10, annually: priced("SchoolLevel2Annually"), monthly: priced("SchoolLevel2Monthly") },
  { teachers: 15, annually: priced("SchoolLevel3Annually"), monthly: priced("SchoolLevel3Monthly") },
  { teachers: 20, annually: priced("SchoolLevel4Annually"), monthly: priced("SchoolLevel4Monthly") },
  { teachers: 30, annually: priced("SchoolUnlimitedAnnually"), monthly: priced("SchoolUnlimitedMonthly") },
] as const satisfies readonly SchoolLevel[];

/** The seats of the last level, which is as many as can be bought. */
export const MOST_TEACHERS = 30;

const formatter = new Intl.NumberFormat("en-us", { style: "currency", currency: "USD" });

/** Cents as dollars. */
export function formatPrice(price: number): string {
  return formatter.format(price / 100);
}

/** What is left after a discount in percent. */
export function discounted(price: number, percentage: number): number {
  return price - (price * percentage) / 100;
}

/**
 * A year's price by the month. Legacy behavior: a percentage in floating point, which with some discounts rounds to a
 * neighboring cent (elements/src/entry/home/pricing/table.ts:7, PB-Q-home-34).
 */
export function byMonth(price: number): number {
  const twelfth = (10 / 12) * 10;
  return (price * twelfth) / 100;
}
