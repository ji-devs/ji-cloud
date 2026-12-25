import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { StripeRedirectParams } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { component, mount, unmountAll } from "../../../ui/overlay/testing";
import { makeProfile, makeSummary, requests, SCHOOL, settle, signIn, stubApi, type Answers } from "../testing";
import { Subscribe2Page } from "./subscribe2";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>() }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));

const SUBSCRIBE = "POST /v1/billing/subscribe";
const PROFILE = "GET /v1/user/me/profile";
const PARAMS: StripeRedirectParams = { setup_intent: "seti_1", setup_intent_client_secret: "seti_1_secret", redirect_status: "Succeeded" };
let answers: Answers;
let sent: ReturnType<typeof stubApi>;

beforeEach(async () => {
  mocks.toasts.length = 0;
  answers = { [SUBSCRIBE]: [201, null], [PROFILE]: [200, makeProfile({ given_name: "Fresh" })] };
  sent = stubApi(answers);
  history.replaceState(null, "", "/user/subscribe-2");
  await signIn(makeProfile());
});
afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

async function open(params: StripeRedirectParams | null, promo: string | null): Promise<void> {
  mount(() => <Subscribe2Page planType="SchoolLevel1Monthly" params={params} promo={promo} />);
  await settle();
}
const url = (): string => `${location.pathname}${location.search}`;

it("subscribes, reads the profile again and welcomes the user", async () => {
  await open(PARAMS, "SPRING");
  expect(sent.map(({ request, body }) => [request, body])).toEqual([
    [SUBSCRIBE, '{"setup_intent_id":"seti_1","plan_type":"school-level1-monthly","promotion_code":"SPRING"}'],
    [PROFILE, ""],
  ]);
  expect(component("Subscribe2").childNodes).toHaveLength(0);
  expect([getUser()?.given_name, url()]).toEqual(["Fresh", "/user/welcome?subscribed=true"]);
});

it("a school goes on to its page; without a payment method nulls are sent", async () => {
  answers[PROFILE] = [200, makeProfile({ account_summary: makeSummary({ school_id: SCHOOL }) })];
  await open(null, null);
  expect(sent[0]?.body).toBe('{"setup_intent_id":null,"plan_type":"school-level1-monthly","promotion_code":null}');
  expect(url()).toBe("/user/school-end");
});

it.each(["RequiresPaymentMethod", "Processing"] as const)("a payment method that was not accepted (%s) subscribes nothing and brings the form back", async (redirect_status) => {
  await open({ ...PARAMS, redirect_status }, "SPRING");
  expect([requests(sent), mocks.toasts, url()]).toEqual([
    [],
    ["error: Your payment method was not accepted. Please try again."],
    "/user/subscribe-1/school-level-1-monthly?promo=SPRING",
  ]);
});

it.each([
  [501, { Service: { DisabledService: "Stripe" } }, "error: Error: Stripe"],
  [400, { InvalidPromotionCode: "SPRING" }, "error: Error: Invalid promotion code SPRING"],
])("a refusal %i brings the form back with its error", async (status, body, toast) => {
  answers[SUBSCRIBE] = [status, body];
  await open(PARAMS, "SPRING");
  expect([requests(sent), mocks.toasts, url()]).toEqual([[SUBSCRIBE], [toast], "/user/subscribe-1/school-level-1-monthly?promo=SPRING"]);
});

it("loaded again after it has subscribed, the page goes on", async () => {
  answers[SUBSCRIBE] = [400, "SubscriptionExists"];
  await open(PARAMS, null);
  expect([requests(sent), mocks.toasts, url()]).toEqual([[SUBSCRIBE, PROFILE], [], "/user/welcome?subscribed=true"]);
});

it("subscribed, but the profile fails: the error and the empty page", async () => {
  answers[PROFILE] = [500, { message: "Internal Server Error" }];
  await open(PARAMS, null);
  expect([requests(sent), mocks.toasts.length, url()]).toEqual([[SUBSCRIBE, PROFILE], 1, "/user/subscribe-2"]);
});
