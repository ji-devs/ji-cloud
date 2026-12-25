// The prices of the subscription plans and the two spellings of a plan (shared/rust/src/domain/billing.rs:20-64, 705-768).
//
// Owns: PLAN_PRICES, ROUTE_PLAN_TYPE_TO_PLAN_TYPE. Consumers: pages/user/plans.ts, subscribe1 and subscribe2 of pages/user,
// pages/home/pricing/prices.ts. Cases: billing.test.ts, plans.test.ts, prices.test.ts.
import type { PlanType, RoutePlanType } from "../contract/index";

/** In cents. */
export const PLAN_PRICES: Readonly<Record<PlanType, number>> = {
  "individual-basic-monthly": 17_99,
  "individual-basic-annually": 180_00,
  "individual-pro-monthly": 29_99,
  "individual-pro-annually": 300_00,
  "school-level1-monthly": 115_00,
  "school-level2-monthly": 150_00,
  "school-level3-monthly": 200_00,
  "school-level4-monthly": 250_00,
  "school-unlimited-monthly": 300_00,
  "school-level1-annually": 1_250_00,
  "school-level2-annually": 1_500_00,
  "school-level3-annually": 2_000_00,
  "school-level4-annually": 2_500_00,
  "school-unlimited-annually": 3_000_00,
};

/**
 * A plan of a URL as the API spells it. Legacy behavior: the two spellings of a school plan differ
 * (shared/rust/src/domain/billing.rs:708, PB-Q-user-account-42).
 */
export const ROUTE_PLAN_TYPE_TO_PLAN_TYPE: Readonly<Record<RoutePlanType, PlanType>> = {
  IndividualBasicMonthly: "individual-basic-monthly",
  IndividualBasicAnnually: "individual-basic-annually",
  IndividualProMonthly: "individual-pro-monthly",
  IndividualProAnnually: "individual-pro-annually",
  SchoolLevel1Monthly: "school-level1-monthly",
  SchoolLevel2Monthly: "school-level2-monthly",
  SchoolLevel3Monthly: "school-level3-monthly",
  SchoolLevel4Monthly: "school-level4-monthly",
  SchoolUnlimitedMonthly: "school-unlimited-monthly",
  SchoolLevel1Annually: "school-level1-annually",
  SchoolLevel2Annually: "school-level2-annually",
  SchoolLevel3Annually: "school-level3-annually",
  SchoolLevel4Annually: "school-level4-annually",
  SchoolUnlimitedAnnually: "school-unlimited-annually",
};
