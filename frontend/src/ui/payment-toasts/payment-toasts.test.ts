import { afterEach, expect, it, vi } from "vitest";
import { accountErrorMessage, billingErrorMessage, toastOnAccountErr, toastOnBillingErr } from "./payment-toasts";

const mock = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("../toasts/toasts", async (original) => ({ ...(await original<object>()), error: mock.error }));
afterEach(() => mock.error.mockClear());

it.each([
  [accountErrorMessage("UserHasAccount"), "User already has an existing account"],
  [accountErrorMessage({ SchoolNameExists: "Oak" }), "A school name of Oak already exists"],
  [accountErrorMessage({ NotFound: "No account" }), "No account"],
  [accountErrorMessage({ Service: { DisabledService: "Stripe" } }), "Stripe"],
  [billingErrorMessage("SubscriptionExists"), "Account has an existing subscription"],
  [billingErrorMessage({ NotFound: "No subscription" }), "Not found: No subscription"],
  [billingErrorMessage({ InvalidPromotionCode: "SPRING" }), "Invalid promotion code SPRING"],
  [
    billingErrorMessage({ InvalidUpgradePlanType: { upgrade_to: "school-unlimited-annually", upgrade_from: "school-level1-monthly" } }),
    "Cannot upgrade to School - 20+ Annual from School - Up to 5 Monthly",
  ],
  [
    billingErrorMessage({ InvalidUpgradePlanType: { upgrade_to: "individual-basic-monthly", upgrade_from: "individual-pro-annually" } }),
    "Cannot upgrade to Individual Basic Monthly from Individual Pro Annual",
  ],
  [
    billingErrorMessage({ InvalidUpgradePlanType: { upgrade_to: "school-level4-annually", upgrade_from: "school-unlimited-monthly" } }),
    "Cannot upgrade to School - Up to 20 Annual from School - 20+ Monthly",
  ],
])("%s", (shown, expected) => {
  expect(shown).toBe(expected);
});

it("toasts the error and hands the answer back", () => {
  const failed = { ok: false, error: { kind: "Response", error: "Forbidden" } } as const;
  expect(toastOnAccountErr(failed)).toBe(failed);
  expect(toastOnBillingErr({ ok: false, error: { kind: "Connection" } }).ok).toBe(false);
  toastOnAccountErr({ ok: false, error: { kind: "Response", error: { JsonPayloadError: {} } } });
  expect(toastOnBillingErr({ ok: true, value: null })).toEqual({ ok: true, value: null });
  expect(mock.error.mock.calls).toEqual([["Forbidden"], ["We couldn’t reach Jigzi. Please check your connection and try again."], ["The server couldn’t do that. Please try again."]]);
});

const STRIPE = "The payment service couldn’t do this. Please check the payment details and try again.";

it("a failure of Stripe is told as one", () => {
  const failed = { ok: false, error: { kind: "Response", error: "Stripe" } } as const;
  expect(toastOnBillingErr(failed)).toBe(failed);
  expect(toastOnAccountErr(failed)).toBe(failed);
  expect(mock.error.mock.calls).toEqual([[STRIPE], [STRIPE]]);
});
