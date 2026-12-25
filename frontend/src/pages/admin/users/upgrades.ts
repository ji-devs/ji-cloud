// The plans an admin can move a user to (shared/rust/src/domain/billing.rs:737-766, 817-834, 988-1055, 1212-1236).
//
// Consumers: upgrade-select. Cases: upgrades.test.ts.
import type { PlanType } from "../../../contract/index";

interface Plan {
  readonly type: PlanType;
  /** PlanType::as_str. Legacy behavior: a school plan is spelled differently there and in the API's JSON (billing.rs:734, 817-834, PB-Q-user-account-42). */
  readonly text: string;
  readonly isSchool: boolean;
  readonly level: number;
  readonly isAnnual: boolean;
}

const individual = (level: number, name: "basic" | "pro", interval: "monthly" | "annually"): Plan => ({
  type: `individual-${name}-${interval}`,
  text: `individual-${name}-${interval}`,
  isSchool: false,
  level,
  isAnnual: interval === "annually",
});

const schools = (interval: "monthly" | "annually"): readonly Plan[] => {
  const common = { isSchool: true, isAnnual: interval === "annually" };
  return [
    ...([1, 2, 3, 4] as const).map((level) => ({ ...common, type: `school-level${level}-${interval}` as const, text: `school-level-${level}-${interval}`, level })),
    { ...common, type: `school-unlimited-${interval}`, text: `school-unlimited-${interval}`, level: 5 },
  ];
};

/** PlanType::iter. */
const PLANS: readonly Plan[] = [
  individual(1, "basic", "monthly"),
  individual(1, "basic", "annually"),
  individual(2, "pro", "monthly"),
  individual(2, "pro", "annually"),
  ...schools("monthly"),
  ...schools("annually"),
];

/** can_upgrade_from: the same or a higher level of the same kind, and never from an annual plan to a monthly one. */
const canUpgrade = (to: Plan, from: Plan): boolean =>
  to !== from && to.isSchool === from.isSchool && to.level >= from.level && (to.isAnnual || !from.isAnnual);

/** What `from` can be upgraded to, in the order of the options. */
export function upgradesFrom(from: PlanType): readonly Plan[] {
  const plan = PLANS.find(({ type }) => type === from);
  return plan === undefined ? [] : PLANS.filter((to) => canUpgrade(to, plan));
}

/** PlanType::try_from(&str). */
export function planTypeFromText(text: string): PlanType | undefined {
  return PLANS.find((plan) => plan.text === text)?.type;
}
