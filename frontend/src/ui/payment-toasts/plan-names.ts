// The names of the subscription plans as Rust prints them (Display of PlanType, shared/rust/src/domain/billing.rs:768-812).
//
// Consumers: payment-toasts (admin and user pages), the users table of the admin pages. Cases: payment-toasts.test.ts.
import type { PlanType } from "../../contract/index";

// Legacy behavior: a school's annual plan does not say so, and the last level names itself after the one before it
// (shared/rust/src/domain/billing.rs:789-808, PB-Q-admin-people-20).
const PLAN_NAMES: Readonly<Record<PlanType, string>> = {
  "individual-basic-monthly": "Individual Basic Monthly",
  "individual-basic-annually": "Individual Basic Annual",
  "individual-pro-monthly": "Individual Pro Monthly",
  "individual-pro-annually": "Individual Pro Annual",
  "school-level1-monthly": "School - Up to 5 Monthly",
  "school-level2-monthly": "School - Up to 10 Monthly",
  "school-level3-monthly": "School - Up to 15 Monthly",
  "school-level4-monthly": "School - Up to 20 Monthly",
  "school-unlimited-monthly": "School - 20+ Monthly",
  "school-level1-annually": "School - Up to 5",
  "school-level2-annually": "School - Up to 10",
  "school-level3-annually": "School - Up to 15",
  "school-level4-annually": "School - Up to 20",
  "school-unlimited-annually": "School - 20+",
};

export const planName = (planType: PlanType): string => PLAN_NAMES[planType];
