import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RoutePlanType } from "../../../contract/index";
import { byText, click, mount, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { hasCrashed, makeProfile, makeSummary, requests, settle, signIn, stubApi, type Answers } from "../testing";
import type { StripeJs } from "./stripe-js";
import { Subscribe1Page } from "./subscribe1";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>(), assigned: new Array<string>(), went: new Array<unknown>(), loads: vi.fn() }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));
vi.mock("../../../lib/auth", async (original) => {
  const auth = await original<typeof import("../../../lib/auth")>();
  return { ...auth, createBrowserAuthEnv: () => ({ ...auth.createBrowserAuthEnv(), assign: (href: string) => mocks.assigned.push(href) }) };
});
vi.mock("../../../lib/routes", async (original) => ({ ...(await original<typeof import("../../../lib/routes")>()), goTo: (route: unknown) => mocks.went.push(route) }));
vi.mock("./stripe-js", () => ({ loadStripe: mocks.loads }));

const BLOCKED = "The payment form could not be loaded. Turn off any ad blocker for this page, then reload it.";
const INTENT = "POST /v1/billing/payment-method";
let answers: Answers;
let sent: ReturnType<typeof stubApi>;

function stubStripe(outcome: "ready" | "loaderror" = "ready") {
  const handlers = new Map<string, () => void>();
  const element = { mount: vi.fn(() => handlers.get(outcome)?.()), on: vi.fn((event: string, handler: () => void) => void handlers.set(event, handler)) };
  const elements = { create: vi.fn(() => element) };
  const js = { elements: vi.fn(() => elements), confirmSetup: vi.fn(() => Promise.resolve({ error: { type: "card_error", message: "declined" } })) } satisfies StripeJs;
  mocks.loads.mockResolvedValue(js);
  return { js, elements, element };
}

beforeEach(async () => {
  stubBrowser();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  for (const list of [mocks.toasts, mocks.assigned, mocks.went]) list.length = 0;
  mocks.loads.mockReset();
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  answers = { [INTENT]: [201, "seti_1_secret_2"] };
  sent = stubApi(answers);
  await signIn(makeProfile());
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(planType: RoutePlanType = "IndividualBasicAnnually", promo: string | null = null): Promise<void> {
  mount(() => <Subscribe1Page planType={planType} promo={promo} />);
  await settle();
}
const promoInput = (): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>('[data-testid="subscribe1.promo"]');
  if (input === null) throw new Error("no promo input");
  return input;
};

it("asks for a setup intent, puts Stripe's form in the page and confirms with the way back", async () => {
  const { js, elements, element } = stubStripe();
  await open("IndividualBasicAnnually", "SPRING");
  expect(sent.map(({ request, body }) => [request, body])).toEqual([[INTENT, '{"plan_type":"individual-basic-annually"}']]);
  expect(byText("Try Jigzi Individual - Basic annual FREE for 7 days").tagName).toBe("H1");
  expect(mocks.loads.mock.calls).toEqual([["pk_test_cSUzMZSsUmmgzHRXPNEq5YOm"]]);
  expect(js.elements.mock.calls).toEqual([[{ clientSecret: "seti_1_secret_2", appearance: { theme: "flat" } }]]);
  expect(elements.create.mock.calls).toEqual([["payment", { layout: { type: "tabs", defaultCollapsed: false } }]]);
  expect(element.mount.mock.calls).toEqual([[document.querySelector('[data-testid="subscribe1.paymentForm"]')]]);
  click(byText("Start free trial"));
  await settle();
  expect(js.confirmSetup.mock.calls).toEqual([
    [{ elements, confirmParams: { return_url: expect.stringMatching(/^http.*\/user\/subscribe-2\/individual-basic-annually\?promo=SPRING$/) as string } }],
  ]);
  expect([mocks.toasts, requests(sent), hasCrashed()]).toEqual([["error: declined"], [INTENT], false]);
});

it("sends the promo code without the white space around it, and white space for none", async () => {
  const { js } = stubStripe();
  await open();
  for (const [typed, query] of [
    ["A&B #1 ", "?promo=A%26B%20%231"],
    ["  ", ""],
    // Rust's White_Space: U+0085 is, U+FEFF is not.
    ["\u0085", ""],
    ["\ufeff", "?promo=%EF%BB%BF"],
  ] as const) {
    promoInput().value = typed;
    promoInput().dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
    flush();
    click(byText("Start free trial"));
    await settle();
    expect(js.confirmSetup).toHaveBeenLastCalledWith(
      expect.objectContaining({ confirmParams: { return_url: expect.stringMatching(new RegExp(`/subscribe-2/individual-basic-annually${query.replace("?", "\\?")}$`)) as string } }),
    );
  }
});

it("a refused setup intent shows its error and neither form nor buttons", async () => {
  answers[INTENT] = [501, { Service: { DisabledService: "Stripe" } }];
  await open();
  expect(mocks.toasts).toEqual(["error: Error: Stripe"]);
  expect([...document.querySelectorAll("button")]).toEqual([]);
  expect(mocks.loads).not.toHaveBeenCalled();
});

it("the trial cannot be started before Stripe's form is there", async () => {
  mocks.loads.mockReturnValue(new Promise(() => undefined));
  await open();
  expect(byText("Start free trial").closest("button")?.disabled).toBe(true);
  click(byText("Start free trial"));
  await settle();
  expect([hasCrashed(), requests(sent)]).toEqual([false, [INTENT]]);
});

it("says so when Stripe.js cannot be loaded", async () => {
  mocks.loads.mockRejectedValue(new Error("Failed to load Stripe.js"));
  await open();
  expect([hasCrashed(), byText(BLOCKED).role]).toEqual([false, "alert"]);
});

it("says so when Stripe's form cannot be loaded, and leaves the button off", async () => {
  stubStripe("loaderror");
  await open();
  expect(byText(BLOCKED).role).toBe("alert");
  expect(byText("Start free trial").closest("button")?.disabled).toBe(true);
});

it("leaves a mistake in a field to Stripe's form", async () => {
  const { js } = stubStripe();
  js.confirmSetup.mockResolvedValue({ error: { type: "validation_error", message: "incomplete" } });
  await open();
  click(byText("Start free trial"));
  await settle();
  expect(mocks.toasts).toEqual([]);
});

it("asks a returning subscriber first; cancel does nothing", async () => {
  const { js } = stubStripe();
  await signIn(makeProfile({ account_summary: makeSummary({ subscription_status: "Expired" }) }));
  await open();
  expect(byText("Jigzi Individual - Basic annual").tagName).toBe("H1");
  click(byText("Start subscription"));
  click(byText("Cancel"));
  await settle();
  expect(js.confirmSetup).not.toHaveBeenCalled();
  click(byText("Start subscription"));
  click(byText("Confirm"));
  await settle();
  expect(js.confirmSetup).toHaveBeenCalledTimes(1);
});

it("a school has 14 days and can add the payment later; an individual cannot", async () => {
  stubStripe();
  await open("SchoolLevel1Monthly", "SPRING");
  expect(byText("Try Jigzi School - Up to 5 teachers - Monthly FREE for 14 days")).toBeDefined();
  click(byText("Add later"));
  expect(mocks.went).toEqual([{ User: { Subscribe2: ["SchoolLevel1Monthly", null, "SPRING"] } }]);
  unmountAll();
  await open();
  expect(() => byText("Add later")).toThrow();
});

it("signed out, goes to the login page without a request (PB-Q-user-account-47)", async () => {
  await signIn(null);
  await open();
  expect(sent).toEqual([]);
  expect(mocks.assigned).toHaveLength(1);
  expect(mocks.assigned[0]).toContain("/user/login?");
  expect(document.body.textContent).toContain("Get a 7 day trial, cancel any time.");
});
