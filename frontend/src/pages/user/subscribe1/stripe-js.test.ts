import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type * as StripeJsModule from "./stripe-js";

const scripts = (): HTMLScriptElement[] => [...document.querySelectorAll<HTMLScriptElement>("script")];
const fire = (type: "load" | "error"): void => {
  scripts().at(-1)?.dispatchEvent(new Event(type));
};
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let stripe: typeof StripeJsModule;
beforeEach(async () => {
  // The module keeps the page's one script.
  vi.resetModules();
  stripe = await import("./stripe-js");
});
afterEach(() => {
  document.head.innerHTML = "";
  delete window.Stripe;
  vi.restoreAllMocks();
});

it("asks for the script once, though the page's start and the form both want it, and registers itself", async () => {
  const register = vi.fn();
  const made = { elements: vi.fn(), confirmSetup: vi.fn(), _registerWrapper: register };
  const constructor = vi.fn(() => made);
  void stripe.preloadStripe();
  expect(scripts()).toEqual([]);
  await tick();
  expect(scripts().map(({ src }) => src)).toEqual(["https://js.stripe.com/v3"]);
  const loading = stripe.loadStripe("pk_test_1");
  await tick();
  expect(scripts()).toHaveLength(1);
  window.Stripe = constructor;
  fire("load");
  expect(await loading).toBe(made);
  expect(constructor.mock.calls).toEqual([["pk_test_1"]]);
  expect(register).toHaveBeenCalledWith({ name: "stripe-js", version: "4.6.0", startTime: expect.any(Number) as number });
});

it("only warns when the start's load fails, and the form then tries with a new tag", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  void stripe.preloadStripe();
  await tick();
  const first = scripts()[0];
  fire("error");
  await tick();
  expect(String(warn.mock.calls[0]?.[0])).toContain("Failed to load Stripe.js");
  const loading = stripe.loadStripe("pk_test_1");
  await tick();
  expect(scripts()).toHaveLength(1);
  expect(scripts()[0]).not.toBe(first);
  fire("error");
  await expect(loading).rejects.toThrow("Failed to load Stripe.js");
});
