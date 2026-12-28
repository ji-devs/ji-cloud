import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { MetadataResponse, UserProfile } from "../../../contract/index";
import { getUser } from "../../../lib/auth";
import { click, component, mount, mouseDown, stubBrowser, unmountAll } from "../../../ui/overlay/testing";
import { OverlayContainer } from "../../../ui/overlay-container/overlay-container";
import { hasCrashed, makeAccount, makeProfile, makeSummary, requests, respond, SCHOOL, settle, signIn, stubApi, uuid, type Answers } from "../testing";
import { SettingsPage } from "./settings";

const mocks = vi.hoisted(() => ({ toasts: new Array<string>(), redirects: new Array<number>() }));
vi.mock("../../../lib/return-page", async (original) => ({ ...(await original<object>()), redirectToNoAuth: (status: number) => mocks.redirects.push(status) }));
vi.mock("../../../ui/toasts/toasts", async (original) => (await import("../testing")).recordToasts(await original(), mocks.toasts));

const PROFILE = "GET /v1/user/me/profile";
const METADATA = "GET /v1/metadata";
const ACCOUNT = "GET /v1/user/me/account";
const PORTAL = "GET /v1/billing/customer-portal";
const PATCH = "PATCH /v1/user/me/profile";
const RESET = "POST /v1/user/password-reset";
const UPGRADE = "POST /v1/billing/subscription/upgrade";
const PAUSE = "PATCH /v1/billing/subscription/pause";
const APPS = "GET /v1/connected-app";
const BASIC_AUTH = "PUT /v1/user/me/basic-auth";

const DATES = { created_at: "2026-01-01T00:00:00Z", updated_at: null };
const AGE_5 = uuid(50);
const AGE_9 = uuid(51);
const METADATA_BODY: MetadataResponse = {
  image_styles: [],
  animation_styles: [],
  resource_types: [],
  image_tags: [],
  age_ranges: [
    { id: AGE_5, display_name: "Ages 5-6", short_display_name: null, ...DATES },
    { id: AGE_9, display_name: "Ages 9-10", short_display_name: null, ...DATES },
  ],
  subjects: [{ id: uuid(52), display_name: "Hebrew", ...DATES }],
  affiliations: [{ id: uuid(53), display_name: "Reform", ...DATES }],
};

/** For a test that stands still in time. */
const realTimeout = globalThis.setTimeout.bind(globalThis);
let answers: Answers;
let sent: ReturnType<typeof stubApi>;

beforeEach(() => {
  stubBrowser();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  mocks.toasts.length = 0;
  mocks.redirects.length = 0;
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);
  history.replaceState(null, "", "/user/settings");
  answers = {
    [METADATA]: [200, METADATA_BODY],
    [PORTAL]: [201, "https://billing.example.org/portal"],
    [PATCH]: [204],
    [ACCOUNT]: [200, { account: makeAccount({}) }],
    [APPS]: [200, { apps: [] }],
  };
  sent = stubApi(answers);
});
afterEach(() => {
  vi.useRealTimers();
  unmountAll();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open(profile: Partial<UserProfile> = {}): Promise<void> {
  const user = makeProfile(profile);
  answers[PROFILE] ??= [200, user];
  await signIn(user);
  mount(() => (
    <>
      <SettingsPage />
      <OverlayContainer />
    </>
  ));
  await settle();
}
const subscriber = (plan: "individual-basic-monthly" | "individual-basic-annually" | "school-level3-monthly" = "individual-basic-monthly"): Partial<UserProfile> => ({
  account_summary: makeSummary({ plan_type: plan, plan_tier: "Basic", subscription_status: "Active" }),
});
const input = (testId: string): HTMLInputElement => {
  const element = document.querySelector<HTMLInputElement>(`[data-testid="${testId}"]`);
  if (element === null) throw new Error(`no ${testId}`);
  return element;
};
const type = (testId: string, value: string): void => {
  input(testId).value = value;
  input(testId).dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  flush();
};
const leave = (testId: string): void => void input(testId).dispatchEvent(new Event("change", { bubbles: true }));
const slot = (name: string): string => document.querySelector(`[data-slot="${name}"]`)?.textContent.trim() ?? "none";
const buttons = (): string[] => [...document.querySelectorAll('[data-slot="change-to-annual"] [data-component="ButtonRect"]')].map((button) => button.textContent.trim());
const patches = (): unknown[] => sent.filter(({ request }) => request === PATCH).map(({ body }) => JSON.parse(body) as unknown);
const clickButton = (text: string): void => {
  const button = [...document.querySelectorAll<HTMLElement>("button")].find((element) => element.textContent.trim() === text);
  if (button === undefined) throw new Error(`no button ${text}`);
  click(button);
};
/** The button of a slot. */
const edit = (name: string): void => click([...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"] button`)].at(-1) ?? document.body);

it("asks for profile, metadata, the connected apps, what is hidden and nothing more without an account, and fills in the page", async () => {
  await open({ age_ranges: [AGE_9] });
  expect(requests(sent)).toEqual([PROFILE, METADATA, APPS, "GET /v1/visibility"]);
  expect([input("settings.email").value, input("settings.givenName").value, input("settings.username").value]).toEqual(["uma@example.org", "Uma", "uma"]);
  expect(slot("age-groups")).toBe("Ages 9-10");
  expect(document.querySelector('[data-section="plan"]')).toBeNull();
});

it("marks the link of the section the scroll has reached", async () => {
  await open();
  const main = document.querySelector<HTMLElement>("main");
  Object.defineProperty(document.querySelector('[data-section="jigzi-filters"]'), "offsetTop", { value: 400 });
  Object.defineProperties(main, { scrollHeight: { value: 2000 }, clientHeight: { value: 500 } });
  const active = (): string[] => [...document.querySelectorAll('nav a[data-active="true"]')].map((link) => link.getAttribute("href") ?? "");
  const scroll = (top: number): string[] => {
    Object.defineProperty(main, "scrollTop", { configurable: true, value: top });
    main?.dispatchEvent(new Event("scroll"));
    flush();
    return active();
  };
  expect([scroll(0), scroll(399), scroll(400)]).toEqual([["#basic-info"], ["#basic-info"], ["#jigzi-filters"]]);
});

it("a name is saved when its field is left or the typing pauses: the whole profile, in the API's order", async () => {
  await open({ organization: "Oak", location: "Here", age_ranges: [AGE_5] });
  type("settings.givenName", "U");
  type("settings.givenName", "Um");
  await settle();
  expect(patches()).toEqual([]);
  leave("settings.givenName");
  await settle();
  type("settings.familyName", "Two");
  await vi.waitFor(() => expect(patches()).toHaveLength(2), 3000);
  await settle();
  expect(sent.filter(({ request }) => request === PATCH).map(({ body }) => body)).toEqual([
    `{"given_name":"Um","family_name":"One","profile_image":null,"language_app":"en","language_emails":"en","organization":"Oak","persona":[],"subjects":[],"age_ranges":["${AGE_5}"],"affiliations":[],"location":"Here"}`,
    `{"given_name":"Um","family_name":"Two","profile_image":null,"language_app":"en","language_emails":"en","organization":"Oak","persona":[],"subjects":[],"age_ranges":["${AGE_5}"],"affiliations":[],"location":"Here"}`,
  ]);
  // The header shows the new name.
  expect(getUser()).toMatchObject({ given_name: "Um", family_name: "Two" });
});

it("a first name that is left empty goes back to the saved one", async () => {
  await open();
  type("settings.givenName", "U");
  type("settings.givenName", "");
  leave("settings.givenName");
  await settle();
  expect([input("settings.givenName").value, patches()]).toEqual(["Uma", []]);
  type("settings.familyName", "");
  leave("settings.familyName");
  await settle();
  expect(patches()).toHaveLength(1);
});

it("a failed save says so", async () => {
  await open();
  answers[PATCH] = [500, {}];
  type("settings.givenName", "Um");
  leave("settings.givenName");
  await settle();
  expect([hasCrashed(), mocks.toasts]).toEqual([false, ["error: We couldn’t save your changes. Please check your connection and try again."]]);
});

it("nothing can be saved before the profile is there, and a failed one can be asked for again", async () => {
  answers[PROFILE] = [500, {}];
  await open();
  expect(document.querySelector("h1")?.textContent).toBe("We couldn’t load this page");
  let answerProfile: (response: Response) => void = () => undefined;
  answers[PROFILE] = () => new Promise((resolve) => (answerProfile = resolve));
  clickButton("Try again");
  await settle();
  expect(input("settings.givenName").disabled).toBe(true);
  edit("affiliations-edit");
  click(document.querySelector<HTMLElement>('[data-component="InputCheckbox"] input') ?? document.body);
  await settle();
  expect([patches(), mocks.toasts]).toEqual([[], ["error: Your profile is still loading. Please try again in a moment."]]);
  answerProfile(respond([200, makeProfile()]));
  await settle();
  expect([input("settings.givenName").value, input("settings.givenName").disabled]).toEqual(["Uma", false]);
});

it("an id the metadata does not have shows nothing; without metadata a message says so", async () => {
  answers[METADATA] = [500, {}];
  await open({ age_ranges: [uuid(99)] });
  expect([slot("age-groups"), mocks.toasts]).toEqual(["", ["error: The lists of ages, subjects and affiliations could not be loaded. Please reload the page."]]);
  unmountAll();
  answers[METADATA] = [200, METADATA_BODY];
  delete answers[PROFILE];
  await open({ age_ranges: [uuid(99), AGE_5] });
  expect([hasCrashed(), slot("age-groups")]).toEqual([false, "Ages 5-6"]);
});

it("signed out, it asks for nothing and leads to the login", async () => {
  await signIn(null);
  mount(() => <SettingsPage />);
  await settle();
  expect([hasCrashed(), requests(sent), mocks.redirects]).toEqual([false, [], [401]]);
});

it("the options popup saves on each toggle, and closes on Done, the X, Escape and a click beside it", async () => {
  await open({ age_ranges: [AGE_5] });
  edit("age-groups-edit");
  expect(component("UserProfileOptionsPopup").textContent).toContain("Which age group are you interested in?");
  const boxes = [...document.querySelectorAll<HTMLInputElement>('[data-component="InputCheckbox"] input')];
  expect(boxes.map(({ checked }) => checked)).toEqual([true, false]);
  for (const box of boxes) {
    click(box);
    await settle();
  }
  expect(patches()).toEqual([expect.objectContaining({ age_ranges: [] }), expect.objectContaining({ age_ranges: [AGE_9] })]);
  expect(slot("age-groups")).toBe("Ages 9-10");
  clickButton("Done");
  await settle();
  edit("affiliations-edit");
  expect(component("UserProfileOptionsPopup").textContent).toContain("What type of content do you want to access?");
  mouseDown(document.body);
  await settle();
  expect([document.querySelector('[data-component="UserProfileOptionsPopup"]'), patches().length]).toEqual([null, 2]);
  const close = [() => click(input("settings.closeOptions")), () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))];
  for (const closeIt of close) {
    edit("relevant-subjects-edit");
    closeIt();
    await settle();
    expect([document.querySelector('[data-component="UserProfileOptionsPopup"]'), patches().length]).toEqual([null, 2]);
  }
});

it("choosing a language saves it", async () => {
  await open();
  const select = document.querySelector<HTMLElement>('[data-testid="settings.language"]');
  click(select?.querySelector<HTMLElement>('[data-slot="anchor"]') ?? document.body);
  click([...(select?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])].find((option) => option.textContent.trim() === "Hebrew") ?? document.body);
  await settle();
  expect(patches()).toEqual([expect.objectContaining({ language_emails: "he", language_app: "en" })]);
  expect(select?.querySelector('[data-slot="anchor"]')?.textContent).toContain("Hebrew");
});

it("sends the reset email, says so for five seconds and offers it again", async () => {
  answers[RESET] = [204];
  await open();
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  clickButton("Reset");
  expect(document.querySelector<HTMLButtonElement>('[data-slot="reset-password"] button')?.disabled).toBe(true);
  for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => realTimeout(resolve, 2));
  flush();
  expect(slot("reset-password")).toBe("Email sent to uma@example.org");
  const request = sent.find(({ request: name }) => name === RESET);
  expect([request?.body, request?.headers["x-csrf"]]).toEqual(['{"email":"uma@example.org"}', undefined]);
  vi.advanceTimersByTime(4999);
  flush();
  expect(slot("reset-password")).toContain("Email sent");
  vi.advanceTimersByTime(1);
  flush();
  expect(slot("reset-password")).toBe("Reset");
});

it("a failed reset says so and can be tried again", async () => {
  answers[RESET] = [500, {}];
  await open();
  clickButton("Reset");
  await settle();
  expect([hasCrashed(), mocks.toasts, slot("reset-password")]).toEqual([false, ["error: We couldn’t send the email. Please try again."], "Reset"]);
});

it("switches a Google user to a password after a question, and tells of the email once it was sent", async () => {
  answers[BASIC_AUTH] = [500, {}];
  await open({ is_oauth: true });
  clickButton("Switch to Email/Password Login");
  clickButton("Cancel");
  await settle();
  expect(requests(sent)).not.toContain(BASIC_AUTH);
  clickButton("Switch to Email/Password Login");
  clickButton("Enable");
  await settle();
  expect(requests(sent)).toContain(BASIC_AUTH);
  expect(document.body.textContent).not.toContain("We have sent you a reset password email.");
  expect(mocks.toasts).toEqual(["error: We couldn’t enable password login. Please try again."]);
  answers[BASIC_AUTH] = [204];
  clickButton("Switch to Email/Password Login");
  clickButton("Enable");
  await settle();
  expect(document.body.textContent).toContain("We have sent you a reset password email.");
  clickButton("OK");
  expect(`${location.pathname}${location.search}`).toBe("/user/settings");
});

it("a click on the email says how to change it", async () => {
  await open();
  click(input("settings.email"));
  expect(document.querySelector('a[href="mailto:info@jewishinteractive.org"]')?.textContent).toBe("contact us");
  clickButton("OK");
  expect(document.querySelector('a[href^="mailto:"]')).toBeNull();
});

it("shows a Basic monthly plan with its portal link and buttons", async () => {
  answers[ACCOUNT] = [
    200,
    { account: makeAccount({}, { stripe_payment_method_id: "pm_1", payment_method_type: { Card: { last4: "4242", payment_network: "union-pay", exp_month: 1, exp_year: 2030 } } }) },
  ];
  await open(subscriber());
  expect(requests(sent)).toEqual([PROFILE, METADATA, ACCOUNT, APPS, PORTAL]);
  expect(["plan-type", "plan-price", "plan-renewal-label", "plan-renews-on", "plan-payment-method"].map(slot)).toEqual([
    "Individual - Basic monthly",
    "$17.99 per month",
    "Renews on",
    "Mar 5, 2026",
    "UnionPay••••4242",
  ]);
  expect(document.querySelector('[data-section="plan"] h2')?.textContent).toBe("My current plan");
  expect(document.querySelector('[data-slot="portal-link"] a')?.getAttribute("href")).toBe("https://billing.example.org/portal");
  expect(buttons()).toEqual(["Switch to Annual Billing", "Switch to Pro Monthly", "Pause subscription"]);
});

it("a profile that comes after the plan still fills the page", async () => {
  let answerProfile: (response: Response) => void = () => undefined;
  answers[PROFILE] = () => new Promise((resolve) => (answerProfile = resolve));
  await open(subscriber());
  expect(requests(sent)).toContain(PORTAL);
  answerProfile(respond([200, makeProfile()]));
  await settle();
  expect(input("settings.givenName").value).toBe("Uma");
});

it("switches to annual billing after a yes: the plan is read again, the toast and the user follow", async () => {
  answers[UPGRADE] = [204];
  await open(subscriber());
  clickButton("Switch to Annual Billing");
  expect(document.body.textContent).toContain("You will be charged $180.00 per year. A renewal reminder will be sent 30 days before the end of your subscription.");
  clickButton("Cancel");
  await settle();
  expect(requests(sent)).not.toContain(UPGRADE);
  clickButton("Switch to Annual Billing");
  clickButton("Confirm");
  await settle();
  expect(requests(sent).slice(5)).toEqual([UPGRADE, ACCOUNT]);
  expect(sent[5]?.body).toBe('{"plan_type":"individual-basic-annually"}');
  expect(mocks.toasts).toEqual(["success: Plan updated successfully!"]);
  expect([getUser()?.account_summary?.plan_type, slot("plan-type"), buttons()]).toEqual(["individual-basic-annually", "Individual - Basic annual", ["Switch to Pro Annually"]]);
});

it("a refused change shows its error and reads nothing again", async () => {
  answers[UPGRADE] = [404, { NotFound: "No subscription" }];
  await open(subscriber());
  clickButton("Switch to Pro Monthly");
  expect(document.body.textContent).toContain("You will be charged $29.99 per month. You can pause your subscription or cancel at any time.");
  clickButton("Confirm");
  await settle();
  expect([requests(sent).slice(5), mocks.toasts]).toEqual([[UPGRADE], ["error: Not found: No subscription"]]);
});

it.each([
  [[204] as const, ["notice: Subscription paused"], "Expired on", "Resume subscription"],
  [[501, { Service: { DisabledService: "Stripe" } }] as const, ["error: Stripe"], "Renews on", "Pause subscription"],
])("pausing answered %o", async (answer, toasts, label, button) => {
  answers[PAUSE] = answer;
  await open(subscriber());
  clickButton("Pause subscription");
  clickButton("Pause");
  await settle();
  expect(sent.at(-1)).toMatchObject({ request: PAUSE, body: '{"paused":true}' });
  expect([mocks.toasts, slot("plan-renewal-label")]).toEqual([toasts, label]);
  expect(buttons()).toContain(button);
  expect(document.querySelector('[data-testid="settings.pausedPill"]') !== null).toBe(answer[0] === 204);
});

it("without a portal link, a pause still says that it worked", async () => {
  answers[PORTAL] = [501, { Service: { DisabledService: "Stripe" } }];
  answers[PAUSE] = [204];
  await open(subscriber());
  clickButton("Pause subscription");
  clickButton("Pause");
  await settle();
  expect(requests(sent).slice(5)).toEqual([PAUSE, PORTAL]);
  expect(mocks.toasts).toEqual(["error: Stripe", "notice: Subscription paused", "error: Stripe"]);
});

it.each([
  ["an annual plan", { is_trial: false }, "individual-basic-annually"],
  ["a trial", { is_trial: true }, "individual-basic-monthly"],
] as const)("%s that is paused can be resumed", async (_what, subscription, plan_type) => {
  answers[ACCOUNT] = [200, { account: makeAccount({ status: "Paused", ...subscription }) }];
  await open({ account_summary: makeSummary({ plan_type }) });
  expect(buttons()).toEqual(["Resume subscription"]);
});

it("a plan without a customer at Stripe does not ask for the portal link", async () => {
  const { stripe_customer_id: _customer, ...account } = makeAccount({});
  answers[ACCOUNT] = [200, { account }];
  await open(subscriber());
  expect(requests(sent)).toEqual([PROFILE, METADATA, ACCOUNT, APPS]);
});

it("offers a school's admin the larger plans; a no clears the choice", async () => {
  answers[`GET /v1/schools/${SCHOOL}`] = [200, { school: null, account: makeAccount({ price: 20000 }), users: [] }];
  const summary = makeSummary({ plan_type: "school-level3-monthly", school_id: SCHOOL });
  await open({ account_summary: summary });
  const schoolRead = requests(sent)[2];
  expect(schoolRead).toContain(SCHOOL);
  if (schoolRead !== `GET /v1/schools/${SCHOOL}`) throw new Error(`the school is read from ${String(schoolRead)}`);
  expect(document.querySelector('[data-section="plan"] h2')?.textContent).toBe("School plan");
  const select = document.querySelector<HTMLElement>('[data-testid="settings.upgradeSelect"]');
  click(select?.querySelector<HTMLElement>('[data-slot="anchor"]') ?? document.body);
  const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-testid="settings.upgradeSelect"] [role="option"]')];
  expect(options().map((option) => option.textContent.trim())).toEqual(["Up to 20 teachers", "Up to 30 teachers"]);
  click(options()[1] ?? document.body);
  expect(document.body.textContent).toContain("You will be charged $300.00 per month.");
  expect(select?.querySelector('[data-slot="anchor"]')?.textContent).toContain("Up to 30 teachers");
  clickButton("Cancel");
  await settle();
  expect(select?.querySelector('[data-slot="anchor"]')?.textContent).not.toContain("Up to 30 teachers");
  expect(requests(sent)).not.toContain(UPGRADE);
});

it("a teacher of a school sees the plan's name alone", async () => {
  answers[`GET /v1/schools/${SCHOOL}`] = [200, { school: null, account: null, users: [] }];
  await open({ account_summary: makeSummary({ plan_type: "school-level3-monthly", school_id: SCHOOL, is_admin: false, subscription_status: "Paused" }) });
  expect(slot("plan-type")).toContain("School - Up to 15 teachers - Monthly");
  expect(document.querySelector('[data-testid="settings.pausedPill"]')).not.toBeNull();
  expect([slot("plan-price"), requests(sent).includes(PORTAL)]).toEqual(["none", false]);
  expect(document.querySelector('[data-section="plan"] h2')?.textContent).toBe("School plan");
});

it("a failed account request is a toast", async () => {
  answers[ACCOUNT] = [500, "InternalServerError"];
  await open(subscriber());
  expect([mocks.toasts, hasCrashed()]).toEqual([["error: Internal server error"], false]);
});

it("lists the connected apps, and removes one after a question", async () => {
  const app = { name: "Claude", site: "claude.ai", createdAt: "2026-12-01T10:00:00Z", lastUsedAt: "2026-12-05T10:00:00Z" };
  answers[APPS] = [200, { apps: [{ ...app, id: uuid(80) }, { ...app, id: uuid(81), name: "Cursor", site: null }] }];
  const remove = `DELETE /v1/connected-app/${uuid(80)}`;
  answers[remove] = [500, {}];
  await open();
  const listed = (): string[] => [...document.querySelectorAll('[data-testid="settings.connectedApp"]')].map((row) => row.textContent.replace("Remove", ""));
  expect(listed()).toEqual(["Claudeclaude.ai, last used Dec 5, 2026", "CursorOn your computer, last used Dec 5, 2026"]);
  const removeFirst = async (): Promise<void> => {
    clickButton("Remove");
    await settle();
    click([...document.querySelectorAll<HTMLElement>("#root button")].find((button) => button.textContent.trim() === "Remove") ?? document.body);
    await settle();
  };
  await removeFirst();
  expect([listed().length, mocks.toasts.length]).toEqual([2, 1]);
  answers[remove] = [204];
  await removeFirst();
  expect(listed()).toEqual(["CursorOn your computer, last used Dec 5, 2026"]);
});
