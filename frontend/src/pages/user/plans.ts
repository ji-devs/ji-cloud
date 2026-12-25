// The subscription plans: names, billing interval and what a plan can be changed to
// (shared/rust/src/domain/billing.rs:20-64, 705-1200).
//
// Consumers: settings (plan section), school-start, subscribe1. Cases: plans.test.ts.
import type { BillingInterval, PlanType } from "../../contract/index";
import { PLAN_PRICES } from "../../lib/billing";
import { panic } from "../../lib/crash";

export const INDIVIDUAL_TRIAL_PERIOD = 7;
export const SCHOOL_TRIAL_PERIOD = 14;

interface Plan {
  /** PlanType::display_name */
  readonly displayName: string;
  /** PlanType::user_display_name */
  readonly userDisplayName: string;
  readonly interval: BillingInterval;
  /** In cents. */
  readonly price: number;
  /** 0 for an individual plan, else the place among the school plans of the same interval. */
  readonly schoolLevel: number;
}

const individual = (tier: "Basic" | "Pro", interval: BillingInterval, price: number): Plan => ({
  displayName: `Individual - ${tier} ${interval === "Monthly" ? "monthly" : "annual"}`,
  userDisplayName: tier,
  interval,
  price,
  schoolLevel: 0,
});

const school = (schoolLevel: number, teachers: number, interval: BillingInterval, price: number): Plan => ({
  displayName: `School - Up to ${teachers} teachers${interval === "Monthly" ? " - Monthly" : ""}`,
  userDisplayName: `Up to ${teachers} teachers`,
  interval,
  price,
  schoolLevel,
});

const PLANS: Readonly<Record<PlanType, Plan>> = {
  "individual-basic-monthly": individual("Basic", "Monthly", PLAN_PRICES["individual-basic-monthly"]),
  "individual-basic-annually": individual("Basic", "Annually", PLAN_PRICES["individual-basic-annually"]),
  "individual-pro-monthly": individual("Pro", "Monthly", PLAN_PRICES["individual-pro-monthly"]),
  "individual-pro-annually": individual("Pro", "Annually", PLAN_PRICES["individual-pro-annually"]),
  "school-level1-monthly": school(1, 5, "Monthly", PLAN_PRICES["school-level1-monthly"]),
  "school-level2-monthly": school(2, 10, "Monthly", PLAN_PRICES["school-level2-monthly"]),
  "school-level3-monthly": school(3, 15, "Monthly", PLAN_PRICES["school-level3-monthly"]),
  "school-level4-monthly": school(4, 20, "Monthly", PLAN_PRICES["school-level4-monthly"]),
  "school-unlimited-monthly": school(5, 30, "Monthly", PLAN_PRICES["school-unlimited-monthly"]),
  "school-level1-annually": school(1, 5, "Annually", PLAN_PRICES["school-level1-annually"]),
  "school-level2-annually": school(2, 10, "Annually", PLAN_PRICES["school-level2-annually"]),
  "school-level3-annually": school(3, 15, "Annually", PLAN_PRICES["school-level3-annually"]),
  "school-level4-annually": school(4, 20, "Annually", PLAN_PRICES["school-level4-annually"]),
  "school-unlimited-annually": school(5, 30, "Annually", PLAN_PRICES["school-unlimited-annually"]),
};

export const planOf = (planType: PlanType): Plan => PLANS[planType];

export const isIndividualPlan = (planType: PlanType): boolean => PLANS[planType].schoolLevel === 0;

/** monthly_to_annual: an annual plan is a crash. */
export function monthlyToAnnual(planType: PlanType): PlanType {
  switch (planType) {
    case "individual-basic-monthly":
      return "individual-basic-annually";
    case "individual-pro-monthly":
      return "individual-pro-annually";
    case "school-level1-monthly":
      return "school-level1-annually";
    case "school-level2-monthly":
      return "school-level2-annually";
    case "school-level3-monthly":
      return "school-level3-annually";
    case "school-level4-monthly":
      return "school-level4-annually";
    case "school-unlimited-monthly":
      return "school-unlimited-annually";
    default:
      return panic("explicit panic");
  }
}

/** basic_to_pro for the two Basic plans; undefined for any other (SubscriptionTier::Pro). */
export function basicToPro(planType: PlanType): PlanType | undefined {
  if (planType === "individual-basic-monthly") return "individual-pro-monthly";
  return planType === "individual-basic-annually" ? "individual-pro-annually" : undefined;
}

const SCHOOL_PLANS = [
  ...(["school-level1-monthly", "school-level2-monthly", "school-level3-monthly", "school-level4-monthly", "school-unlimited-monthly"] as const),
  ...(["school-level1-annually", "school-level2-annually", "school-level3-annually", "school-level4-annually", "school-unlimited-annually"] as const),
];

/** The school plans that can_upgrade_from_same_interval allows from a school plan. */
export function schoolUpgrades(from: PlanType): readonly PlanType[] {
  return SCHOOL_PLANS.filter((plan) => PLANS[plan].interval === PLANS[from].interval && PLANS[plan].schoolLevel > PLANS[from].schoolLevel);
}
