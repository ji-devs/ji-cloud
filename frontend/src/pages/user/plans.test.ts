import { expect, it } from "vitest";
import { ROUTE_PLAN_TYPE_TO_PLAN_TYPE } from "../../lib/billing";
import { basicToPro, isIndividualPlan, monthlyToAnnual, planOf, schoolUpgrades } from "./plans";

it("names and prices as in shared/rust/src/domain/billing.rs", () => {
  expect(planOf("individual-basic-monthly")).toMatchObject({ displayName: "Individual - Basic monthly", userDisplayName: "Basic", interval: "Monthly", price: 1799 });
  expect(planOf("individual-pro-annually")).toMatchObject({ displayName: "Individual - Pro annual", price: 30000 });
  expect(planOf("school-level2-monthly")).toMatchObject({ displayName: "School - Up to 10 teachers - Monthly", userDisplayName: "Up to 10 teachers", price: 15000 });
  expect(planOf("school-unlimited-annually")).toMatchObject({ displayName: "School - Up to 30 teachers", price: 300000 });
});

it("maps every monthly plan to its annual one", () => {
  for (const plan of Object.values(ROUTE_PLAN_TYPE_TO_PLAN_TYPE).filter((type) => planOf(type).interval === "Monthly")) {
    const annual = monthlyToAnnual(plan);
    expect(planOf(annual)).toMatchObject({ interval: "Annually", schoolLevel: planOf(plan).schoolLevel, userDisplayName: planOf(plan).userDisplayName });
  }
});

it("offers Pro to Basic plans and larger schools of the same interval", () => {
  expect([basicToPro("individual-basic-monthly"), basicToPro("individual-basic-annually"), basicToPro("individual-pro-monthly"), basicToPro("school-level1-monthly")]).toEqual([
    "individual-pro-monthly",
    "individual-pro-annually",
    undefined,
    undefined,
  ]);
  expect(schoolUpgrades("school-level3-annually")).toEqual(["school-level4-annually", "school-unlimited-annually"]);
  expect(schoolUpgrades("school-unlimited-monthly")).toEqual([]);
  expect([isIndividualPlan("individual-pro-monthly"), isIndividualPlan("school-level1-monthly")]).toEqual([true, false]);
});
