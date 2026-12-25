import { expect, it } from "vitest";
import type { UserResponse } from "../../../contract/index";
import { userResponseToEditableUser } from "./editable-user";
import { makeUser } from "./testing";

const of = (user: Partial<UserResponse>) => userResponseToEditableUser(makeUser(1, user));

it("writes the plan with its status and what is due (PB-Q-admin-people-20)", () => {
  expect(of({ planType: "individual-pro-monthly", subscriptionStatus: "Active", amountDueInCents: 1250 }).subscription).toBe("Individual Pro Monthly (Active, Due: 12.5)");
  expect(of({ planType: "school-level2-annually", subscriptionStatus: "Canceled", amountDueInCents: 1000 }).subscription).toBe("School - Up to 10 (Canceled, Due: 10)");
  expect(of({ planType: "individual-basic-annually", amountDueInCents: 0 }).subscription).toBe("Individual Basic Annual ()");
  expect(of({ planType: "school-unlimited-monthly", subscriptionStatus: "Paused" }).subscription).toBe("School - 20+ Monthly (Paused)");
  expect(of({}).subscription).toBe("");
  // An f32: 17.99 prints as 17.99, and a large amount loses its cents.
  expect(of({ planType: "individual-basic-monthly", amountDueInCents: 1799 }).subscription).toBe("Individual Basic Monthly (, Due: 17.99)");
  expect(of({ planType: "individual-basic-monthly", amountDueInCents: 123_456_789 }).subscription).toBe("Individual Basic Monthly (, Due: 1234567.9)");
});

it("knows a plan to upgrade only while it is active (PB-Q-admin-people-19)", () => {
  expect(of({ planType: "individual-pro-monthly", subscriptionStatus: "Active" }).planType).toBe("individual-pro-monthly");
  expect(of({ planType: "individual-pro-monthly", subscriptionStatus: "Canceled" }).planType).toBeNull();
});

it("writes the dates in UTC, the trial, and the school with the role", () => {
  const user = of({ currentPeriodEnd: "2026-03-05T23:30:00Z", isTrial: true, lastLogin: "2026-02-01T08:09:10.123Z", schoolName: "Oak", isAdmin: true });
  expect([user.currentPeriodEnd, user.lastLogin, user.schoolAccount]).toEqual(["2026-03-05 (Trial)", "2026-02-01 08:09", "Oak (Admin)"]);
  expect(of({ schoolName: "Oak" }).schoolAccount).toBe("Oak (User)");
  expect([of({}).currentPeriodEnd, of({}).lastLogin, of({}).schoolAccount]).toEqual(["", "-", ""]);
});
