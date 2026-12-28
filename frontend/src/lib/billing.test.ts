import { expect, it } from "vitest";
import { PLAN_PRICES, ROUTE_PLAN_TYPE_TO_PLAN_TYPE } from "./billing";

it("every plan has its price and one spelling in a URL", () => {
  // shared/rust/src/domain/billing.rs:35-64
  expect(Object.values(PLAN_PRICES)).toEqual([1799, 18000, 2999, 30000, 11500, 15000, 20000, 25000, 30000, 125000, 150000, 200000, 250000, 300000]);
  expect(Object.values(ROUTE_PLAN_TYPE_TO_PLAN_TYPE).sort()).toEqual(Object.keys(PLAN_PRICES).sort());
});
