// Registration, the email and OAuth pages, the password reset and the welcome page, through the router.
import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PANIC_MESSAGE_HTML } from "../../lib/crash";
import { initUser, setUser } from "../../lib/auth";
import { goToUrl } from "../../lib/routes";
import { UserRouter } from "./router";
import { makeProfile, makeSummary, SCHOOL } from "./testing";
import { error as toastError } from "../../ui/toasts/toasts";

vi.mock(import("../../ui/toasts/toasts"), { spy: true });

const page = vi.hoisted(() => ({ assigned: new Array<string>(), alerts: new Array<string>() }));
vi.mock("../../lib/auth", async (original) => {
  const auth = await original<typeof import("../../lib/auth")>();
  return {
    ...auth,
    createBrowserAuthEnv: () => ({ ...auth.createBrowserAuthEnv(), assign: (href: string) => page.assigned.push(href), alert: (text: string) => page.alerts.push(text) }),
  };
});

interface Sent {
  readonly path: string;
  readonly method: string;
  readonly credentials: RequestCredentials;
  readonly csrf: string | null;
  readonly body: string;
}

const sent: Sent[] = [];
type Answer = () => Response | Promise<Response>;
let answers = new Map<string, Answer>();
let dispose: (() => void) | undefined;

beforeEach(() => {
  sent.length = 0;
  answers = new Map();
  // jsdom has none; the dropdowns of step 2 watch their size.
  vi.stubGlobal("ResizeObserver", class { observe(): void {} unobserve(): void {} disconnect(): void {} });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const { pathname, search } = new URL(request.url);
    const path = `${pathname}${search}`;
    sent.push({ path, method: request.method, credentials: request.credentials, csrf: request.headers.get("X-CSRF"), body: await request.text() });
    return (answers.get(path) ?? (() => new Response("{}", { status: 500 })))();
  });
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  flush();
  document.body.innerHTML = "";
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The answer to a path with its query, from now on. */
function answer(path: string, status: number, body?: unknown): void {
  answers.set(path, () => new Response(body === undefined ? null : JSON.stringify(body), { status }));
}

function answerWith(path: string, reply: Answer): void {
  answers.set(path, reply);
}

function open(url: string): void {
  dispose?.();
  document.body.innerHTML = "";
  goToUrl(url);
  flush();
  const root = document.createElement("div");
  document.body.appendChild(root);
  dispose = render(() => <UserRouter />, root);
  flush();
}

function find<T extends Element = HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

const byTestId = <T extends Element>(id: string): T => find<T>(`[data-testid="${id}"]`);

function type(testId: string, value: string): void {
  const input = byTestId<HTMLInputElement>(testId);
  input.value = value;
  input.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true }));
  flush();
}

function press(testId: string): void {
  byTestId<HTMLElement>(testId).click();
  flush();
}

function pressText(text: string, selector = "button"): void {
  const element = [...document.querySelectorAll<HTMLElement>(selector)].find((candidate) => candidate.textContent.trim() === text);
  if (element === undefined) throw new Error(`no ${selector} "${text}"`);
  element.click();
  flush();
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
}

const pageText = (): string => document.body.textContent;
const here = (): string => `${window.location.pathname}${window.location.search}`;

let errors: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  page.assigned.length = 0;
  page.alerts.length = 0;
  errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  await initUser({ client: { withAuth: () => Promise.reject(new Error("unused")), withAuthStatus: () => Promise.resolve({ result: { ok: false, error: { kind: "Connection" } }, status: 0 }) } });
  setUser(null);
});

const crashed = (): boolean => document.body.innerHTML === PANIC_MESSAGE_HTML;
const occurrences = (text: string): number => pageText().split(text).length - 1;
const CSRF = "X-CSRF";

// ---------- the account ----------

it("registers with an email and shows where the link went", async () => {
  answer("/v1/user", 201);
  open("/user/register");
  type("register.email", " New.User+1@Example.com ");
  type("register.password", "hunter22");
  press("register.submit");
  await settle();
  expect(sent).toEqual([{ path: "/v1/user", method: "POST", credentials: "same-origin", csrf: null, body: '{"email":"New.User+1@Example.com","password":"hunter22"}' }]);
  expect(here()).toBe("/user/send-email-confirmation/New.User+1@Example.com");
  expect(pageText()).toContain("Heads up! We sent an email to  New.User+1@Example.com");
});

it("checks both fields only after a submit and sends nothing", async () => {
  open("/user/register");
  type("register.password", "12345");
  expect(pageText()).not.toContain("at least 6 characters");
  expect(find('[data-component="PasswordStrength"]').nextElementSibling?.textContent).toBe("Weak");
  press("register.submit");
  await settle();
  expect(pageText()).toContain("Email address can't be empty");
  expect(pageText()).toContain("Your password should be at least 6 characters");
  type("register.password", "");
  expect(pageText()).toContain("Password can't be empty");
  expect(sent).toEqual([]);
});

it("says that the email is taken, and marks both fields for another failure", async () => {
  open("/user/register");
  type("register.email", "a@b.c");
  type("register.password", "123456");
  answer("/v1/user", 409, {});
  press("register.submit");
  await settle();
  expect(occurrences("An account is already set up with this email address")).toBe(1);
  type("register.email", "a@b.cd");
  answer("/v1/user", 500, {});
  press("register.submit");
  await settle();
  expect(occurrences("Error signing up")).toBe(2);
  // The password's error holds back the next try until the password changes.
  type("register.email", "a@b.c");
  press("register.submit");
  await settle();
  expect(sent).toHaveLength(2);
  type("register.password", "1234567");
  press("register.submit");
  await settle();
  expect(sent).toHaveLength(3);
});

it("asks to register first only when the URL says so, and goes to the login page from any part of the footer", () => {
  open("/user/register");
  expect(pageText()).not.toContain("Please register before logging in");
  open("/user/register?login_before_register=true");
  expect(pageText()).toContain("Please register before logging in");
  find('[data-component="RegisterFooter"] footer').click();
  flush();
  expect(here()).toBe("/user/login");
  expect(find('[data-component="UserLogin"]')).toBeTruthy();
});

it("leaves for Google with the register kind", async () => {
  answer("/v1/session/oauth/url/google/register", 200, { url: "https://accounts.example/r" });
  open("/user/register");
  pressText("Sign up with Google", '[data-component="ButtonGoogle"]');
  await settle();
  expect(page.assigned).toEqual(["https://accounts.example/r"]);
});

// ---------- the confirmation email ----------

const EMAIL_PATH = "/v1/user/verify-email";

it("sends the email again and says so, or says that it could not", async () => {
  open("/user/send-email-confirmation/x@y.z");
  answer(EMAIL_PATH, 500, {});
  pressText("Send again");
  await settle();
  expect(sent).toEqual([{ path: EMAIL_PATH, method: "POST", credentials: "same-origin", csrf: null, body: '{"resend":{"email":"x@y.z"}}' }]);
  expect(pageText()).toContain("Still nothing? ");
  expect(errors).toHaveBeenCalledWith("Got error!");
  expect(vi.mocked(toastError)).toHaveBeenCalledWith("We couldn’t send the email. Please try again in a moment.");
  answerWith(EMAIL_PATH, () => new Response(null, { status: 204 }));
  pressText("Send again");
  await settle();
  expect(pageText()).not.toContain("Still nothing?");
  pressText("We have just sent you another email", '[data-component="ButtonEmailSend"]');
  await settle();
  expect(sent).toHaveLength(3);
});

it("verifies the token with credentials, keeps the session and goes on to step 1", async () => {
  answer(EMAIL_PATH, 200, { csrf: "VC" });
  open("/user/verify-email/tok-123");
  await settle();
  expect(sent).toEqual([{ path: EMAIL_PATH, method: "POST", credentials: "include", csrf: null, body: '{"verify":{"token":"tok-123"}}' }]);
  expect(localStorage.getItem(CSRF)).toBe("VC");
  expect(here()).toBe("/user/continue-registration");
  expect(pageText()).toContain("Sign Up - Step 1");
});

it.each([[500, "{}"], [401, "{}"], [200, "null"]])("says that the link did not work when the token is answered with %i %s", async (status, body) => {
  answerWith(EMAIL_PATH, () => new Response(body, { status }));
  open("/user/verify-email/tok-123");
  await settle();
  expect(pageText()).toContain("This link didn’t work");
  expect(pageText()).toContain("Go to login");
  expect(errors).toHaveBeenCalledWith("Got error!");
  expect(localStorage.getItem(CSRF)).toBeNull();
});

it("says that the link did not work when the token cannot be sent", async () => {
  answerWith(EMAIL_PATH, () => Promise.reject(new TypeError("Failed to fetch")));
  open("/user/verify-email/tok-123");
  await settle();
  expect(sent.map(({ path }) => path)).toEqual([EMAIL_PATH]);
  expect(errors).toHaveBeenCalledWith("Got error!");
  expect(pageText()).toContain("This link didn’t work");
  expect(pageText()).toContain("Go to login");
  expect(crashed()).toBe(false);
  expect(here()).toBe("/user/verify-email/tok-123");
  expect(localStorage.getItem(CSRF)).toBeNull();
});

it("gives up the verification with its page", async () => {
  let reply = (_response: Response): void => undefined;
  answerWith(EMAIL_PATH, () => new Promise<Response>((resolve) => { reply = resolve; }));
  open("/user/verify-email/tok-123");
  await settle();
  open("/user/login");
  reply(new Response('{"csrf":"VC"}', { status: 200 }));
  await settle();
  expect(here()).toBe("/user/login");
  expect(localStorage.getItem(CSRF)).toBeNull();
});

// ---------- the way back from Google ----------

const OAUTH_PATH = "/v1/session/oauth";

it("logs in with the code", async () => {
  answer(OAUTH_PATH, 201, { login: { csrf: "OC" } });
  open("/user/login-oauth?code=4%2FabC");
  await settle();
  expect(sent).toEqual([{ path: OAUTH_PATH, method: "POST", credentials: "include", csrf: null, body: '{"google":{"code":"4/abC","redirect_kind":"login"}}' }]);
  expect(localStorage.getItem(CSRF)).toBe("OC");
  expect(page.assigned).toEqual([window.location.origin]);
});

it("goes on to the page the login was opened for, also with Google and after signing up", async () => {
  open("/user/login?redirect=%2Fasset%2Fplay%2Fjig%2Fa%3Fb%3D1");
  await settle();
  answer(OAUTH_PATH, 201, { login: { csrf: "OC" } });
  open("/user/login-oauth?code=abc");
  await settle();
  expect(page.assigned).toEqual([`${window.location.origin}/asset/play/jig/a?b=1`]);

  open("/user/login?redirect=%2Fhome%2Fsearch");
  await settle();
  await toStep2();
  await pickPlace();
  choose("register.language", "Hebrew");
  choose("register.persona", "Tutor");
  press("register.terms");
  press("register.oneMoreStep");
  await settle();
  answer(CREATE_PATH, 201, { csrf: "NEW" });
  press("register.submit");
  await settle();
  expect(page.assigned.slice(1)).toEqual([`${window.location.origin}/home/search`]);
});

const PROFILE = { email: "g@x.io", name: null, profilePicture: "https://img.example/p.png", givenName: " Dana ", familyName: "Levi", locale: null };

it("goes on to step 1 with Google's names, or to the email confirmation", async () => {
  answer(OAUTH_PATH, 201, { register: { csrf: "RC", oauth_profile: PROFILE, needs_email_verification: false } });
  open("/user/register-oauth?code=abc");
  await settle();
  expect(sent[0]?.body).toBe('{"google":{"code":"abc","redirect_kind":"register"}}');
  expect(localStorage.getItem(CSRF)).toBe("RC");
  expect(here()).toBe("/user/continue-registration?email=g%40x.io&profilePicture=https%3A%2F%2Fimg.example%2Fp.png&givenName=+Dana+&familyName=Levi");
  expect(find<HTMLInputElement>('[data-testid="register.firstname"]').value).toBe(" Dana ");
  expect(find<HTMLInputElement>('[data-testid="register.lastname"]').value).toBe("Levi");
  answer(OAUTH_PATH, 201, { register: { csrf: "RC", oauth_profile: PROFILE, needs_email_verification: true } });
  open("/user/register-oauth?code=abd");
  await settle();
  expect(here()).toBe("/user/send-email-confirmation/g@x.io");
});

it("names in the URL only what Google's answer has", async () => {
  answer(OAUTH_PATH, 201, { register: { csrf: "RC", oauth_profile: { email: "g@x.io" }, needs_email_verification: false } });
  open("/user/register-oauth?code=abc");
  await settle();
  expect(here()).toBe("/user/continue-registration?email=g%40x.io");
});

it("sends who has a password to the login page, and says so after any other failure", async () => {
  answer(OAUTH_PATH, 409, {});
  open("/user/login-oauth?code=abc");
  await settle();
  expect(here()).toBe("/user/login?basic_tried_oauth=true");
  expect(pageText()).toContain("try logging in with a password");
  answer(OAUTH_PATH, 400, {});
  open("/user/login-oauth?code=abc");
  await settle();
  expect(pageText()).toContain("Signing in with Google didn’t work");
});

it("says that it did not work when the code cannot be sent", async () => {
  answerWith(OAUTH_PATH, () => Promise.reject(new TypeError("Failed to fetch")));
  open("/user/login-oauth?code=abc");
  await settle();
  expect(sent.map(({ path }) => path)).toEqual([OAUTH_PATH]);
  expect(pageText()).toContain("Signing in with Google didn’t work");
  expect(localStorage.getItem(CSRF)).toBeNull();
});

// ---------- the three steps ----------

const lookup = (name: string): string => `/v1/user/lookup?name=${name}`;

it("shows what step 1 misses, each error until its field changes", async () => {
  open("/user/continue-registration");
  press("register.next");
  expect(occurrences("Can't be empty!")).toBe(3);
  expect(pageText()).toContain("You must be at least 18 to register with Jigzi.");
  type("register.firstname", "  ");
  expect(occurrences("Can't be empty!")).toBe(2);
  press("register.next");
  expect(occurrences("Can't be empty!")).toBe(3);
  press("register.over18");
  expect(pageText()).not.toContain("You must be at least 18");
  await settle();
  expect(sent).toEqual([]);
});

function fillStep1(username: string): void {
  type("register.firstname", " Ann ");
  type("register.lastname", "Lee");
  type("register.username", ` ${username} `);
  press("register.over18");
  press("register.next");
}

it("stays on step 1 for a taken username", async () => {
  answer(lookup("taken"), 200, { id: "00000000-0000-0000-0000-000000000001" });
  open("/user/continue-registration");
  fillStep1("taken");
  await settle();
  expect(sent.map(({ path, credentials }) => [path, credentials])).toEqual([[lookup("taken"), "same-origin"]]);
  expect(pageText()).toContain("Sorry, this username is taken. Please try another.");
  expect(pageText()).toContain("Step 1");
});

const options = (testId: string): HTMLElement[] => [...find(`[data-testid="${testId}"]`).querySelectorAll<HTMLElement>('[role="option"]')];
const choose = (testId: string, text: string): void => {
  find(`[data-testid="${testId}"] [data-slot="anchor"]`).click();
  flush();
  const option = [...options(testId), ...document.querySelectorAll<HTMLElement>('[role="option"]')].find((candidate) => candidate.textContent.trim() === text);
  if (option === undefined) throw new Error(`no option ${text}`);
  option.click();
  flush();
};

const TEL_AVIV = { input: "Tel Aviv-Yafo, Israel", place: { address_components: [{ long_name: "Israel", short_name: "IL", types: ["country"] }] } };

/** Google's Places library, with one place. */
function stubPlaces(): void {
  class Place {
    readonly addressComponents = [{ longText: "Israel", shortText: "IL", types: ["country"] }];
    fetchFields(): Promise<void> {
      return Promise.resolve();
    }
  }
  const suggestion = { placePrediction: { placeId: "p1", text: { text: TEL_AVIV.input }, secondaryText: { text: "Israel" } } };
  vi.stubGlobal("google", { maps: { places: { AutocompleteSuggestion: { fetchAutocompleteSuggestions: () => Promise.resolve({ suggestions: [suggestion] }) }, Place } } });
}

async function pickPlace(): Promise<void> {
  type("register.location", "tel");
  await settle();
  find('[data-component="InputLocation"] li').dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  await settle();
}

const METADATA = {
  image_styles: [], animation_styles: [], resource_types: [], image_tags: [],
  age_ranges: [{ id: "a1", display_name: "Ages 3-5" }, { id: "a2", display_name: "Ages 6-8" }],
  affiliations: [{ id: "f1", display_name: "Reform" }],
  subjects: [{ id: "s1", display_name: "Hebrew" }, { id: "s2", display_name: "History" }],
};
const CREATE_PATH = "/v1/user/me/profile";

async function toStep2(): Promise<void> {
  stubPlaces();
  answer(lookup("annlee"), 404, {});
  answer("/v1/metadata", 200, METADATA);
  open("/user/continue-registration");
  fillStep1("annlee");
  await settle();
  expect(pageText()).toContain("Sign Up - Step 2");
}

it("marks what step 2 misses", async () => {
  await toStep2();
  press("register.oneMoreStep");
  expect(document.querySelectorAll('[data-component="InputWrapper"][data-error]')).toHaveLength(3);
  expect(pageText()).toContain("Required");
  expect(pageText()).not.toContain("Already have an account?");
  // A chosen place stays when its text is edited, and goes with an empty text.
  await pickPlace();
  type("register.location", " ");
  choose("register.language", "Hebrew");
  choose("register.persona", "Tutor");
  press("register.terms");
  press("register.oneMoreStep");
  expect(document.querySelectorAll('[data-component="InputWrapper"][data-error]')).toHaveLength(1);
  expect(pageText()).toContain("Step 2");
});

it("registers a teacher with everything filled in", async () => {
  localStorage.setItem(CSRF, "VC");
  await toStep2();
  await pickPlace();
  type("register.location", "somewhere else");
  choose("register.language", "English");
  choose("register.persona", "Tutor");
  choose("register.persona", "Parent");
  choose("register.persona", "Teacher");
  choose("register.persona", "Parent");
  expect(find('[data-testid="register.persona"]').textContent).toContain("Tutor, Teacher");
  type("register.organization", " My School ");
  press("register.terms");
  press("register.marketing");
  press("register.oneMoreStep");
  expect(pageText()).toContain("Sign Up - Step 3");
  expect(document.querySelector('[data-testid="register.submit"]')).toBeNull();
  await settle();
  const boxes = [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  expect(boxes.map((box) => box.parentElement?.textContent)).toEqual(["Ages 3-5", "Ages 6-8", "Hebrew", "History", "Reform"]);
  for (const at of [0, 1, 3, 4, 4]) boxes[at]?.click();
  answer(CREATE_PATH, 201, { csrf: "NEW" });
  press("register.submit");
  await settle();
  const last = sent.at(-1);
  expect([last?.path, last?.method, last?.credentials, last?.csrf]).toEqual([CREATE_PATH, "POST", "include", "VC"]);
  expect(last?.body).toBe(
    JSON.stringify({
      username: "annlee", over_18: true, given_name: "Ann", family_name: "Lee", language_app: "en", language_emails: "en", languages_spoken: ["en"],
      timezone: "Asia/Jerusalem", opt_into_edu_resources: true, organization: "My School", persona: ["Tutor", "Teacher"], subjects: ["s2"], age_ranges: ["a1", "a2"],
      location: JSON.stringify(TEL_AVIV),
    }),
  );
  expect(localStorage.getItem(CSRF)).toBe("NEW");
  expect(here()).toBe("/user/welcome?subscribed=false");
  expect(pageText()).toContain("Welcome to your Jigzi  family!");
});

it("alerts for the known failures of the last step, and crashes on another", async () => {
  await toStep2();
  await pickPlace();
  choose("register.language", "Hebrew");
  choose("register.persona", "Tutor");
  press("register.terms");
  press("register.oneMoreStep");
  await settle();
  for (const status of [401, 409, 422]) {
    answer(CREATE_PATH, status, {});
    press("register.submit");
    await settle();
  }
  expect(page.alerts).toEqual(["Not authorized!", "User already exists!", "Empty username!"]);
  const body: unknown = JSON.parse(sent.at(-1)?.body ?? "");
  expect(Object.keys(typeof body === "object" && body !== null ? body : {})).not.toEqual(expect.arrayContaining(["organization"]));
  answer(CREATE_PATH, 500, {});
  press("register.submit");
  await settle();
  expect(crashed()).toBe(true);
});

it("crashes when step 3 cannot get its lists", async () => {
  await toStep2();
  await pickPlace();
  choose("register.language", "Hebrew");
  choose("register.persona", "Tutor");
  press("register.terms");
  answer("/v1/metadata", 500, {});
  press("register.oneMoreStep");
  await settle();
  expect(crashed()).toBe(true);
});

// ---------- the new password ----------

const PASSWORD_PATH = "/v1/user/me/password";

it("changes the password and goes to the login page", async () => {
  open("/user/password-reset/TOKEN1");
  press("passwordReset.submit");
  expect(pageText()).toContain("Password can't be empty");
  type("passwordReset.password", "new-pass-1");
  answer(PASSWORD_PATH, 401, {});
  press("passwordReset.submit");
  await settle();
  expect(pageText()).toContain("Error resetting your password, please try again");
  expect(here()).toBe("/user/password-reset/TOKEN1");
  answer(PASSWORD_PATH, 204);
  type("passwordReset.password", "new-pass-1");
  press("passwordReset.submit");
  await settle();
  expect(sent.at(-1)).toEqual({ path: PASSWORD_PATH, method: "PUT", credentials: "same-origin", csrf: null, body: '{"change":{"token":"TOKEN1","password":"new-pass-1","force_logout":true}}' });
  expect(here()).toBe("/user/login");
});

// ---------- the welcome page ----------

const links = (): (readonly [string, string | null, string | null])[] => [...document.querySelectorAll('[data-component="ButtonRect"] a')].map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("target")]);

it("leads a guest on, to the plans or to the new plan's settings", () => {
  open("/user/welcome?subscribed=true");
  expect(links()).toEqual([["Start exploring", "/home/search", "_top"], ["Start creating", "/asset/edit/studio", "_top"], ["Upgrade account", "/user/settings#plan", "_top"]]);
  open("/user/welcome");
  expect(links()[2]).toEqual(["Upgrade account", "/home/pricing", "_top"]);
});

it("names the plan, and asks a school for its teachers", () => {
  const summary = makeSummary({ school_id: SCHOOL, plan_type: "school-level2-annually", school_name: "Beit Sefer & Co" });
  const user = makeProfile({ email: "head@school.org", given_name: "Ruth", family_name: "Bar Lev", organization: "Other", account_summary: summary });
  setUser(user);
  open("/user/welcome");
  expect(find("h1").textContent).toBe("Welcome to your Jigzi  School plan!");
  expect(pageText()).toContain("Look out for an email we will send to head@school.org once everyone is processed.");
  const [next, done, help] = links();
  expect(next?.[1]?.split("&entry.751628773=")[1]).toBe("Beit Sefer & Co&entry.1836812708=head@school.org&entry.998789064=Ruth&entry.328136787=Bar Lev");
  expect([next?.[2], done, help]).toEqual(["_blank", ["Done", "/", "_top"], ["schools@jigzi.org", "mailto:schools@jigzi.org", "_top"]]);
  setUser({ ...user, account_summary: { ...summary, school_id: null, plan_type: "individual-pro-monthly" } });
  open("/user/welcome");
  expect(find("h1").textContent).toBe("Welcome to your Jigzi  Pro!");
});
